"""Collects pipeline measurements in memory and writes one row per camera per minute.

The detection loop calls the record_* methods on every frame, so they only touch a lock and a
dict. A daemon thread flushes the counters once a minute, which also serves as the backend's
heartbeat for the uptime metric.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict
from datetime import datetime, timezone

PLATE_REPEAT_S = 120.0  # the same plate on the same camera is recorded at most this often


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _minute_start(ts: float) -> datetime:
    dt = datetime.fromtimestamp(ts, tz=timezone.utc).replace(second=0, microsecond=0)
    return dt.replace(tzinfo=None)


class EvaluationRecorder:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._acc: dict[tuple[str, datetime], dict[str, float]] = defaultdict(lambda: defaultdict(float))
        self._last_plate: dict[tuple[str, str], float] = {}
        self._thread: threading.Thread | None = None
        self._pending_plates: list = []

    def _bucket(self, camera_id: str, ts: float) -> dict[str, float]:
        return self._acc[(camera_id, _minute_start(ts))]

    def record_frame(self, camera_id: str, processing_ms: float, vehicle_crops: int) -> None:
        with self._lock:
            b = self._bucket(camera_id, time.time())
            b["frames"] += 1
            b["processing_ms_sum"] += processing_ms
            b["vehicle_crops"] += vehicle_crops

    def record_alert(self, camera_id: str, processing_latency_ms: float) -> None:
        with self._lock:
            b = self._bucket(camera_id, time.time())
            b["alerts_emitted"] += 1
            b["alert_latency_ms_sum"] += processing_latency_ms

    def record_delivery(self, camera_id: str, delivery_ms: float) -> None:
        with self._lock:
            b = self._bucket(camera_id, time.time())
            b["alerts_delivered"] += 1
            b["delivery_ms_sum"] += delivery_ms

    def record_plate(self, camera_id: str, plate_text: str, crop_width: int) -> bool:
        """Returns True when the read is new enough to store (deduplicated per plate per camera)."""
        now = time.time()
        key = (camera_id, plate_text)
        with self._lock:
            last = self._last_plate.get(key)
            if last is not None and now - last < PLATE_REPEAT_S:
                return False
            self._last_plate[key] = now
            self._bucket(camera_id, now)["plate_reads"] += 1
        with self._lock:
            self._pending_plates.append((camera_id, plate_text, crop_width, _utcnow()))
        return True

    def take_pending_plates(self) -> list:
        with self._lock:
            out, self._pending_plates = self._pending_plates, []
        return out

    def flush(self) -> None:
        from app.db.session import SessionLocal  # noqa: PLC0415
        from app.models.evaluation import PipelineMinute, PlateRead  # noqa: PLC0415

        with self._lock:
            ready = dict(self._acc)
            self._acc = defaultdict(lambda: defaultdict(float))
            # Keep the current minute open so counts for it are not split across rows.
            now_minute = _minute_start(time.time())
            for key in [k for k in ready if k[1] >= now_minute]:
                self._acc[key] = ready.pop(key)
            plates = self._pending_plates
            self._pending_plates = []

        if not ready and not plates:
            return
        db = SessionLocal()
        try:
            for (camera_id, minute), c in ready.items():
                row = db.query(PipelineMinute).filter(
                    PipelineMinute.camera_id == camera_id, PipelineMinute.minute == minute).first()
                if row is None:
                    row = PipelineMinute(camera_id=camera_id, minute=minute, frames=0, processing_ms_sum=0.0,
                                         alerts_emitted=0, alert_latency_ms_sum=0.0, alerts_delivered=0,
                                         delivery_ms_sum=0.0, vehicle_crops=0, plate_reads=0)
                    db.add(row)
                row.frames += int(c["frames"])
                row.processing_ms_sum += c["processing_ms_sum"]
                row.alerts_emitted += int(c["alerts_emitted"])
                row.alert_latency_ms_sum += c["alert_latency_ms_sum"]
                row.alerts_delivered += int(c["alerts_delivered"])
                row.delivery_ms_sum += c["delivery_ms_sum"]
                row.vehicle_crops += int(c["vehicle_crops"])
                row.plate_reads += int(c["plate_reads"])
            for camera_id, text, width, read_at in plates:
                db.add(PlateRead(camera_id=camera_id, plate_text=text, crop_width=width, read_at=read_at))
            db.commit()
        except Exception as exc:  # noqa: BLE001
            db.rollback()
            print(f"[evaluation] flush failed: {exc}", flush=True)
        finally:
            db.close()

    def start(self) -> None:
        if self._thread is not None:
            return

        def loop() -> None:
            while True:
                time.sleep(60)
                try:
                    self.flush()
                except Exception:  # noqa: BLE001
                    pass

        self._thread = threading.Thread(target=loop, daemon=True, name="evaluation-flush")
        self._thread.start()


evaluation_recorder = EvaluationRecorder()
