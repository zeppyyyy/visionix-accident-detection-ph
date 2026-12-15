"""Create a clearly labeled DEMO accident entry from a test clip, for practicing the confirm workflow.

Not a detection: the entry is marked as a manual example in vehicle_types.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.db.session import SessionLocal  # noqa: E402
from app.models.device import AccidentEvent, Camera  # noqa: E402
from app.services.detection.frame_buffer import CLIP_DIR, _apply_faststart  # noqa: E402
from app.services.detection.event_logger import SNAPSHOT_DIR  # noqa: E402

SOURCE = Path("D:/accident_videos/Realistic Highway Car Crashes #11.mp4")
CAMERA_NAME = "TESTCAM07"
CLIP_SECONDS = 15


def main() -> None:
    now = datetime.now(timezone.utc)
    stamp = now.strftime("%Y-%m-%d_%H%M%S")
    CLIP_DIR.mkdir(parents=True, exist_ok=True)
    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)

    cap = cv2.VideoCapture(str(SOURCE))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    clip_name = f"video_clip_demo_{stamp}.mp4"
    clip_path = CLIP_DIR / clip_name
    writer = cv2.VideoWriter(str(clip_path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    snapshot = None
    for i in range(int(fps * CLIP_SECONDS)):
        ok, frame = cap.read()
        if not ok:
            break
        if i == int(fps * 2):
            snapshot = f"{CAMERA_NAME}_demo_{stamp}.jpg"
            cv2.imwrite(str(SNAPSHOT_DIR / snapshot), frame)
        writer.write(frame)
    writer.release()
    cap.release()
    _apply_faststart(clip_path)

    db = SessionLocal()
    try:
        cam = db.query(Camera).filter(Camera.display_name == CAMERA_NAME).first()
        if cam is None:
            raise SystemExit(f"{CAMERA_NAME} not found")
        row = AccidentEvent(
            camera_id=cam.id,
            detected_at=now.replace(tzinfo=None),
            status="pending",
            zone_name="Test videos",
            vehicles="[]",
            vehicle_types=json.dumps(["DEMO - manual example, not a detection"]),
            collision_bbox=json.dumps([0, 0, 0, 0]),
            snapshot_path=snapshot,
            clip_path=clip_name,
            confidence=0.0,
            confirmed_threshold=0.5,
            involves_person=False,
            frame_w=w,
            frame_h=h,
        )
        db.add(row)
        db.commit()
        print("created demo event", row.id, "clip", clip_name, "snapshot", snapshot)
    finally:
        db.close()


if __name__ == "__main__":
    main()
