"""Singleton orchestrator — owns all active StreamHandlers and broadcasts results."""
from __future__ import annotations

import asyncio
import json
import queue
import threading
from datetime import datetime, timezone
from typing import Optional

import random

import cv2
import numpy as np

from app.core.config import settings
from app.services.accident_classifier import accident_classifier
from app.services.learning.replay_buffer import replay_buffer
from .collision_analyzer import CollisionAnalyzer
from .color_detector     import ColorDetector
from .event_logger       import EventLogger
from .frame_buffer       import frame_buffer
from .plate_reader       import PlateReader
from .stream_handler     import StreamHandler
from .vehicle_detector   import VehicleDetector

_SENTINEL = object()


class DetectionManager:
    def __init__(self) -> None:
        self._streams:           dict[str, StreamHandler]      = {}
        self._frame_queues:      dict[str, queue.Queue]        = {}
        self._workers:           dict[str, threading.Thread]   = {}
        self._camera_meta:       dict[str, dict]               = {}   # zone_name etc.
        self._subscribers:       dict[str, set[asyncio.Queue]] = {}
        self._frame_subscribers: dict[str, set[asyncio.Queue]] = {}
        self._lock    = threading.Lock()
        self._loop: Optional[asyncio.AbstractEventLoop] = None

        self._detector           = VehicleDetector()
        self._plate_reader       = PlateReader()
        self._logger             = EventLogger()
        self._collision_analyzer = CollisionAnalyzer()
        self._color_detector     = ColorDetector()

    # ── setup ────────────────────────────────────────────────────────────────

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    # ── stream lifecycle ─────────────────────────────────────────────────────

    def start(self, camera_id: str, stream_url: str, zone_name: str = "") -> None:
        with self._lock:
            if camera_id in self._streams:
                return
            self._camera_meta[camera_id] = {"zone_name": zone_name}
            frame_q: queue.Queue = queue.Queue(maxsize=1)
            self._frame_queues[camera_id] = frame_q
            handler = StreamHandler(
                camera_id=camera_id,
                stream_url=stream_url,
                on_frame=lambda f: self._put_frame(frame_q, f),
                fps_limit=10.0,
            )
            self._streams[camera_id] = handler
            worker = threading.Thread(
                target=self._detection_worker,
                args=(camera_id, frame_q),
                daemon=True,
                name=f"detect-{camera_id}",
            )
            self._workers[camera_id] = worker
        handler.start()
        worker.start()
        print(f"[detection] started pipeline for {camera_id} -> {stream_url}")

    def stop(self, camera_id: str) -> None:
        with self._lock:
            handler = self._streams.pop(camera_id, None)
            frame_q = self._frame_queues.pop(camera_id, None)
            self._workers.pop(camera_id, None)
            self._camera_meta.pop(camera_id, None)
        if handler:
            handler.stop()
        if frame_q:
            try:
                frame_q.put_nowait(_SENTINEL)
            except queue.Full:
                pass

    def active_ids(self) -> list[str]:
        with self._lock:
            return list(self._streams)

    # ── pub / sub ────────────────────────────────────────────────────────────

    def subscribe(self, camera_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=30)
        with self._lock:
            self._subscribers.setdefault(camera_id, set()).add(q)
        return q

    def unsubscribe(self, camera_id: str, q: asyncio.Queue) -> None:
        with self._lock:
            subs = self._subscribers.get(camera_id)
            if subs:
                subs.discard(q)

    def subscribe_frames(self, camera_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=5)
        with self._lock:
            self._frame_subscribers.setdefault(camera_id, set()).add(q)
        return q

    def unsubscribe_frames(self, camera_id: str, q: asyncio.Queue) -> None:
        with self._lock:
            subs = self._frame_subscribers.get(camera_id)
            if subs:
                subs.discard(q)

    # ── frame ingestion ──────────────────────────────────────────────────────

    @staticmethod
    def _put_frame(frame_q: queue.Queue, frame: np.ndarray) -> None:
        try:
            frame_q.put_nowait(frame)
        except queue.Full:
            try:
                frame_q.get_nowait()
                frame_q.put_nowait(frame)
            except (queue.Empty, queue.Full):
                pass

    # ── detection worker ─────────────────────────────────────────────────────

    def _detection_worker(self, camera_id: str, frame_q: queue.Queue) -> None:
        while True:
            try:
                frame = frame_q.get(timeout=10.0)
            except queue.Empty:
                with self._lock:
                    if camera_id not in self._streams:
                        break
                continue
            if frame is _SENTINEL:
                break
            try:
                frame_buffer.feed(camera_id, frame)   # keep rolling clip buffer warm
                self._process(camera_id, frame)
            except Exception as exc:  # noqa: BLE001
                print(f"[detection] worker error for {camera_id}: {exc}")

    # ── frame processing ─────────────────────────────────────────────────────

    def _process(self, camera_id: str, frame: np.ndarray) -> None:
        h, w = frame.shape[:2]
        zone_name = self._camera_meta.get(camera_id, {}).get("zone_name", "")

        # Broadcast JPEG preview to any MJPEG proxy subscribers
        # Capture the queue list under the lock HERE (in the thread), then pass it
        # to the coroutine so the async function never needs to acquire the lock.
        with self._lock:
            frame_subs = list(self._frame_subscribers.get(camera_id, set()))
        if frame_subs and self._loop and not self._loop.is_closed():
            ok, jpeg = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
            if ok:
                asyncio.run_coroutine_threadsafe(
                    self._broadcast_frame(frame_subs, jpeg.tobytes()), self._loop)
        raw = self._detector.detect(frame)

        results: list[dict] = []
        for det in raw:
            x1, y1, x2, y2 = det.bbox
            plate = ""
            if (x2 - x1) >= 50 and (y2 - y1) >= 30:
                crop  = frame[y1:y2, x1:x2]
                plate = self._plate_reader.extract(crop)
            results.append({
                "class":      det.class_name,
                "confidence": det.confidence,
                "bbox":       list(det.bbox),
                "plate":      plate,
            })

        _, collisions = self._collision_analyzer.analyze(camera_id, results)

        has_collision = bool(collisions)

        # ── Self-supervised pseudo-labelling ────────────────────────────────
        # When no heuristic collision is detected, sample vehicle/person crops
        # and label them using the CNN's own confidence score.  This lets the
        # model continuously learn from every frame it watches, not just from
        # heuristic-triggered events.
        #
        # Label policy (mirrors the CNN's own signal back as ground-truth):
        #   prob ≥ 0.82  → label 1  (model is very confident there's an accident)
        #   prob ≤ 0.18  → label 0  (model is very confident it's a normal scene)
        #   otherwise    → skip     (uncertain — don't learn from ambiguous crops)
        #
        # When no trained CNN is available, fall back to always-negative labelling
        # (5% sample rate) — same conservative behaviour as before.
        if not has_collision:
            from ai.inference.classifier import get_classifier  # noqa: PLC0415
            clf = get_classifier()
            for det in raw:
                if random.random() > 0.10:   # 10% sample rate
                    continue
                x1, y1, x2, y2 = det.bbox
                crop = frame[max(0, y1):max(0, y2), max(0, x1):max(0, x2)]
                if crop.size == 0:
                    continue
                if clf.is_model_loaded():
                    result = clf.infer(frame, det.bbox)
                    if result.source == "cnn":
                        if result.accident_probability >= 0.82:
                            replay_buffer.push(crop, 1)
                        elif result.accident_probability <= 0.18:
                            replay_buffer.push(crop, 0)
                else:
                    replay_buffer.push(crop, 0)

        accident_payloads: list[dict] = []
        for col in collisions:
            status = accident_classifier.classify(
                col.confidence,
                frame=frame,
                bbox=tuple(col.collision_bbox),
            )
            if status is None:
                continue   # confidence too low — drop entirely

            # Push confirmed accident crop as positive pseudo-label
            x1, y1, x2, y2 = col.collision_bbox
            acc_crop = frame[max(0, y1):max(0, y2), max(0, x1):max(0, x2)]
            if acc_crop.size > 0:
                replay_buffer.push(acc_crop, 1)

            # Enrich vehicles with color and matching plate
            for v in col.vehicles:
                x1, y1, x2, y2 = v["bbox"]
                crop       = frame[max(0, y1):max(0, y2), max(0, x1):max(0, x2)]
                v["color"] = self._color_detector.detect(crop)
                for det in results:
                    if det["bbox"] == v["bbox"] and det.get("plate"):
                        v["plate"] = det["plate"]
                        break

            threading.Thread(
                target=self._logger.log_accident,
                args=(
                    camera_id, status, col.vehicles,
                    col.collision_bbox, col.confidence,
                    frame.copy(), w, h,
                ),
                kwargs={"zone_name": zone_name},
                daemon=True,
            ).start()

            accident_payloads.append({
                "status":         status,
                "confidence":     col.confidence,
                "collision_bbox": list(col.collision_bbox),
                "vehicles":       col.vehicles,
                "zone_name":      zone_name,
            })

        threading.Thread(
            target=self._logger.log,
            args=(camera_id, results, w, h),
            daemon=True,
        ).start()

        payload = json.dumps({
            "camera_id":  camera_id,
            "timestamp":  datetime.now(timezone.utc).isoformat(),
            "frame_size": [w, h],
            "detections": results,
            "accidents":  accident_payloads,
        })
        self._enqueue(camera_id, payload)

    def _enqueue(self, camera_id: str, payload: str) -> None:
        if self._loop is None or self._loop.is_closed():
            return
        # Capture subscriber list in the calling thread so the coroutine
        # never acquires self._lock (a threading lock must not be held in
        # the async event loop — it would block all request handling).
        with self._lock:
            queues = list(self._subscribers.get(camera_id, set()))
        if queues:
            asyncio.run_coroutine_threadsafe(
                self._broadcast(queues, payload), self._loop)

    async def _broadcast(self, queues: list, payload: str) -> None:
        for q in queues:
            try:
                q.put_nowait(payload)
            except asyncio.QueueFull:
                pass

    async def _broadcast_frame(self, queues: list, jpeg_bytes: bytes) -> None:
        for q in queues:
            try:
                q.put_nowait(jpeg_bytes)
            except asyncio.QueueFull:
                pass


detection_manager = DetectionManager()
