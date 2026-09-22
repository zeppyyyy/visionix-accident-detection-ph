"""REST endpoints for accident / collision events."""
from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.device import AccidentEvent, Alert

router = APIRouter(prefix="/accidents", tags=["accidents"])

SNAPSHOT_DIR = Path(__file__).parents[3] / "snapshots"
CLIP_DIR     = Path(__file__).parents[3] / "clips"


# ── human-review learning feedback ───────────────────────────────────────────

def _learn_from_review(
    snapshot_name:     str | None,
    collision_bbox_json: str | None,
    label: int,   # 1 = accident confirmed by human, 0 = rejected as false positive
) -> None:
    """Load the stored snapshot crop and push it to the replay buffer.

    Runs in a daemon thread so it never blocks the HTTP response.
    Human labels (confirm / reject) are the strongest possible signal —
    they override any pseudo-label the model self-assigned.
    """
    if not snapshot_name or not collision_bbox_json:
        return
    try:
        import cv2                                              # noqa: PLC0415
        from app.services.learning.replay_buffer import replay_buffer  # noqa: PLC0415

        path = SNAPSHOT_DIR / snapshot_name
        if not path.exists():
            return
        frame = cv2.imread(str(path))
        if frame is None:
            return

        bbox = json.loads(collision_bbox_json)
        x1, y1, x2, y2 = [int(v) for v in bbox]
        h, w = frame.shape[:2]

        # Apply the same 25% context margin as the CNN classifier
        bw = max(x2 - x1, 1)
        bh = max(y2 - y1, 1)
        x1 = max(0, x1 - int(bw * 0.25))
        y1 = max(0, y1 - int(bh * 0.25))
        x2 = min(w, x2 + int(bw * 0.25))
        y2 = min(h, y2 + int(bh * 0.25))

        crop = frame[y1:y2, x1:x2]
        if crop.size > 0:
            replay_buffer.push(crop, label)
            print(f"[review] pushed human label={label} crop {crop.shape} from {snapshot_name}")
    except Exception as exc:  # noqa: BLE001
        print(f"[review] learning feedback failed: {exc}")


# ── serialiser ────────────────────────────────────────────────────────────────

def _serialize(row: AccidentEvent) -> dict:
    vehicle_types_raw = getattr(row, "vehicle_types", None)
    return {
        "id":                  row.id,
        "camera_id":           row.camera_id,
        "detected_at":         row.detected_at.isoformat() if row.detected_at else None,
        "status":              getattr(row, "status", "pending"),
        "zone_name":           getattr(row, "zone_name", None),
        "vehicles":            json.loads(row.vehicles)       if row.vehicles       else [],
        "vehicle_types":       json.loads(vehicle_types_raw)  if vehicle_types_raw  else [],
        "collision_bbox":      json.loads(row.collision_bbox) if row.collision_bbox else None,
        "snapshot_path":       row.snapshot_path,
        "clip_path":           getattr(row, "clip_path", None),
        "confidence":          row.confidence,
        "confirmed_threshold": getattr(row, "confirmed_threshold", settings.ACCIDENT_CONFIRMED_THRESHOLD),
        "involves_person":     bool(getattr(row, "involves_person", False)),
        "frame_w":             row.frame_w,
        "frame_h":             row.frame_h,
    }


# ── list & detail ─────────────────────────────────────────────────────────────

@router.get("")
def list_accidents(
    limit:     int            = Query(50, ge=1, le=200),
    camera_id: Optional[str] = Query(None),
    status:    Optional[str] = Query(None, description="confirmed|pending|rejected|escalated"),
    db:        Session        = Depends(get_db),
) -> list[dict]:
    q = db.query(AccidentEvent).order_by(AccidentEvent.detected_at.desc())
    if camera_id:
        q = q.filter(AccidentEvent.camera_id == camera_id)
    if status:
        q = q.filter(AccidentEvent.status == status)
    return [_serialize(r) for r in q.limit(limit).all()]


@router.get("/confirmed")
def list_confirmed(
    limit: int         = Query(50, ge=1, le=200),
    db:    Session     = Depends(get_db),
) -> list[dict]:
    rows = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.status == "confirmed")
        .order_by(AccidentEvent.detected_at.desc())
        .limit(limit)
        .all()
    )
    return [_serialize(r) for r in rows]


@router.get("/pending")
def list_pending(
    limit: int     = Query(50, ge=1, le=200),
    db:    Session = Depends(get_db),
) -> list[dict]:
    rows = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.status == "pending")
        .order_by(AccidentEvent.detected_at.desc())
        .limit(limit)
        .all()
    )
    return [_serialize(r) for r in rows]


@router.get("/{event_id}")
def get_accident(event_id: int, db: Session = Depends(get_db)) -> dict:
    row = db.query(AccidentEvent).filter(AccidentEvent.id == event_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Accident event not found")
    return _serialize(row)


# ── human review actions ──────────────────────────────────────────────────────

@router.patch("/{event_id}/review")
def review_accident(
    event_id: int,
    action: Literal["confirm", "reject", "escalate", "clear", "dispatch"] = Body(..., embed=True),
    db: Session = Depends(get_db),
) -> dict:
    """Human reviewer approves, rejects, or escalates a pending event."""
    row = db.query(AccidentEvent).filter(AccidentEvent.id == event_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Accident event not found")

    status_map = {
        "confirm":  "confirmed",
        "reject":   "rejected",
        "escalate": "escalated",
        "clear":    "cleared",
        "dispatch": "dispatched",
    }
    new_status = status_map[action]
    row.status      = new_status  # type: ignore[assignment]
    row.reviewed_at = datetime.now(timezone.utc)

    # Promote to confirmed → create a critical Alert
    if new_status == "confirmed":
        vehicles = json.loads(row.vehicles) if row.vehicles else []
        classes  = [v["class"] for v in vehicles]
        plates   = [v["plate"] for v in vehicles if v.get("plate")]
        msg = f"[Human confirmed] Collision: {' vs '.join(classes)} on {row.camera_id}"
        if plates:
            msg += f" | Plates: {', '.join(plates)}"
        db.add(Alert(camera_id=row.camera_id, severity="critical", message=msg))

    # Capture these before the session closes (used in background thread)
    snapshot_name    = row.snapshot_path
    collision_bbox_j = row.collision_bbox

    try:
        db.commit()
    except Exception:  # noqa: BLE001
        db.rollback()
        raise HTTPException(status_code=500, detail="DB error")

    # Feed human decision back into the replay buffer so the model learns
    # from reviewer corrections.  Runs off the request thread.
    if new_status in ("confirmed", "rejected"):
        label = 1 if new_status == "confirmed" else 0
        threading.Thread(
            target=_learn_from_review,
            args=(snapshot_name, collision_bbox_j, label),
            daemon=True,
        ).start()

    return _serialize(row)


# ── media serving ─────────────────────────────────────────────────────────────

@router.get("/{event_id}/snapshot")
def get_snapshot(event_id: int, db: Session = Depends(get_db)) -> FileResponse:
    row = db.query(AccidentEvent).filter(AccidentEvent.id == event_id).first()
    if not row or not row.snapshot_path:
        raise HTTPException(status_code=404, detail="Snapshot not available")
    path = SNAPSHOT_DIR / row.snapshot_path
    if not path.exists():
        raise HTTPException(status_code=404, detail="Snapshot file missing on disk")
    return FileResponse(str(path), media_type="image/jpeg")


@router.get("/{event_id}/clip")
def get_clip(event_id: int, request: Request, db: Session = Depends(get_db)) -> Response:
    """Serve the accident clip with HTTP range request support.

    Range requests are required so browsers can seek in the video and so that
    Safari will play it at all (Safari refuses to play without range support).
    """
    row = db.query(AccidentEvent).filter(AccidentEvent.id == event_id).first()
    clip = getattr(row, "clip_path", None) if row else None
    if not clip:
        raise HTTPException(status_code=404, detail="Clip not available")
    path = CLIP_DIR / clip
    if not path.exists():
        raise HTTPException(status_code=404, detail="Clip file missing on disk")

    file_size   = path.stat().st_size
    range_header = request.headers.get("range")

    if range_header:
        byte_range    = range_header.replace("bytes=", "")
        start_str, _, end_str = byte_range.partition("-")
        start = int(start_str) if start_str else 0
        end   = int(end_str)   if end_str   else file_size - 1
        end   = min(end, file_size - 1)
        length = end - start + 1
        with open(path, "rb") as f:
            f.seek(start)
            data = f.read(length)
        return Response(
            content=data,
            status_code=206,
            media_type="video/mp4",
            headers={
                "Content-Range":  f"bytes {start}-{end}/{file_size}",
                "Accept-Ranges":  "bytes",
                "Content-Length": str(length),
                "Cache-Control":  "no-cache",
            },
        )

    with open(path, "rb") as f:
        data = f.read()
    return Response(
        content=data,
        media_type="video/mp4",
        headers={
            "Accept-Ranges":  "bytes",
            "Content-Length": str(file_size),
            "Cache-Control":  "no-cache",
        },
    )
