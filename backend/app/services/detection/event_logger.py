"""Persists DetectionEvent / AccidentEvent rows and auto-raises Alerts."""
from __future__ import annotations

import json
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.device import AccidentEvent, Alert, DetectionEvent

SNAPSHOT_DIR    = Path(__file__).parents[3] / "snapshots"
_POST_CLIP_SECS = 15.0  # seconds of post-accident footage captured before saving
                        # (with CLIP_PRE_SECONDS=15.0, totals a 30s clip: 15s before + 15s after)


class EventLogger:
    # ── regular vehicle detection ────────────────────────────────────────────

    def log(
        self,
        camera_id:  str,
        detections: list[dict],
        frame_w:    int,
        frame_h:    int,
    ) -> None:
        if not detections:
            return
        db = SessionLocal()
        try:
            for det in detections:
                db.add(DetectionEvent(
                    camera_id=camera_id,
                    object_class=det["class"],
                    confidence=det["confidence"],
                    bbox=json.dumps(det["bbox"]),
                    plate=det.get("plate") or None,
                    frame_w=frame_w,
                    frame_h=frame_h,
                ))
                if det.get("plate"):
                    db.add(Alert(
                        camera_id=camera_id,
                        severity="warning",
                        message=f"Plate {det['plate']} detected by {camera_id}",
                    ))
            db.commit()
        except Exception:  # noqa: BLE001
            db.rollback()
        finally:
            db.close()

    # ── accident events ──────────────────────────────────────────────────────

    def log_accident(
        self,
        camera_id:      str,
        status:         str,   # "confirmed" | "pending"
        vehicles:       list[dict],
        collision_bbox: tuple[int, int, int, int],
        confidence:     float,
        frame:          np.ndarray,
        frame_w:        int,
        frame_h:        int,
        zone_name:      str = "",
        kind:           str = "collision",   # "collision" | "sudden_stop"
    ) -> None:
        """Persist the accident event and spawn a deferred thread to save the clip.

        The clip is written _POST_CLIP_SECS after this call so it includes
        both the pre-accident build-up and the actual collision moment.
        """
        snapshot_name = self._save_snapshot(camera_id, frame)

        vehicle_classes  = [v["class"] for v in vehicles]
        involves_person  = "person" in vehicle_classes
        plates = [v["plate"] for v in vehicles if v.get("plate")]
        if kind == "sudden_stop":
            unique_types = ["Sudden Stop"]
            subject = vehicle_classes[0] if vehicle_classes else "vehicle"
            msg = f"Sudden stop: {subject} on {camera_id}"
        else:
            unique_types = list(dict.fromkeys(vehicle_classes))  # ordered, deduplicated
            msg = f"Collision: {' vs '.join(vehicle_classes)} on {camera_id}"
        if plates:
            msg += f" | Plates: {', '.join(plates)}"

        db = SessionLocal()
        event_id: int | None = None
        try:
            event = AccidentEvent(
                camera_id=camera_id,
                status=status,
                zone_name=zone_name or None,
                vehicles=json.dumps(vehicles),
                vehicle_types=json.dumps(unique_types),
                collision_bbox=json.dumps(list(collision_bbox)),
                snapshot_path=snapshot_name,
                clip_path=None,          # filled in by deferred thread
                confidence=confidence,
                confirmed_threshold=0.5,  # default CNN decision threshold
                involves_person=involves_person,
                frame_w=frame_w,
                frame_h=frame_h,
            )
            db.add(event)
            if status == "confirmed":
                db.add(Alert(
                    camera_id=camera_id,
                    severity="critical",
                    message=msg,
                ))
            db.commit()
            db.refresh(event)
            event_id = event.id
            print(f"[accident] {status.upper()} logged for {camera_id}: {msg}")
        except Exception:  # noqa: BLE001
            db.rollback()
        finally:
            db.close()

        if event_id is not None:
            threading.Thread(
                target=self._deferred_clip_save,
                args=(camera_id, event_id),
                daemon=True,
                name=f"clip-{camera_id}-{event_id}",
            ).start()

    # ── internal ─────────────────────────────────────────────────────────────

    def _deferred_clip_save(self, camera_id: str, event_id: int) -> None:
        """Wait for post-accident footage, save the clip, upload it to S3, and
        update the DB record. The local file is deleted once the upload succeeds
        — S3 is the permanent copy; local disk is just the recording buffer."""
        from app.services.detection.frame_buffer import frame_buffer, CLIP_DIR  # noqa: PLC0415
        from app.services import s3_clips  # noqa: PLC0415

        time.sleep(_POST_CLIP_SECS)
        total_seconds = settings.CLIP_PRE_SECONDS + _POST_CLIP_SECS
        clip_name = frame_buffer.save_clip(camera_id, pre_seconds=total_seconds)
        if not clip_name:
            return

        stored_path = clip_name
        local_path = CLIP_DIR / clip_name
        if s3_clips.is_configured():
            key = s3_clips.object_key(camera_id, event_id, clip_name)
            if s3_clips.upload_clip(local_path, key):
                stored_path = key
                try:
                    local_path.unlink()
                except OSError as exc:
                    print(f"[accident] could not remove local clip after S3 upload: {exc}")
            else:
                print(f"[accident] S3 upload failed for event {event_id} — keeping local clip only")

        db = SessionLocal()
        try:
            row = db.query(AccidentEvent).filter(AccidentEvent.id == event_id).first()
            if row:
                row.clip_path = stored_path  # type: ignore[assignment]
                db.commit()
                print(f"[accident] clip saved for event {event_id}: {stored_path}")
        except Exception:  # noqa: BLE001
            db.rollback()
        finally:
            db.close()

    def _save_snapshot(self, camera_id: str, frame: np.ndarray) -> str | None:
        try:
            SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
            ts   = int(datetime.now(timezone.utc).timestamp())
            name = f"{camera_id}_{ts}.jpg"
            cv2.imwrite(str(SNAPSHOT_DIR / name), frame)
            return name
        except Exception:  # noqa: BLE001
            return None
