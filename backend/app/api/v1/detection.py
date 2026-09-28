"""Detection REST control/query routes.

The detection WebSocket (`/api/v1/detection/ws/{camera_id}`) is NOT defined
here. It used to be, but a WebSocket route nested under an APIRouter included
via `include_router()` never actually dispatches on Starlette 0.27 — it silently
shadows nothing and just never matches. The real, working handler lives in
`app/main.py`, registered directly on the `FastAPI` app object. Do not re-add
a WS route here without first confirming the Starlette version bug is fixed;
two definitions at the same path is exactly the duplicate-connection trap this
module used to be part of.
"""
from __future__ import annotations

import json

from fastapi import APIRouter, HTTPException
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.device import Camera, DetectionEvent
from app.services.camera_credentials import CredentialError, camera_stream_url
from app.services.detection.detection_manager import detection_manager

router = APIRouter(prefix="/detection", tags=["detection"])


# ── REST — stream control ─────────────────────────────────────────────────

@router.get("/active")
def active_streams() -> dict:
    """Return the list of camera IDs currently being processed."""
    return {"active": detection_manager.active_ids()}


@router.post("/start/{camera_id}", status_code=200)
def start_detection(camera_id: str) -> dict:
    """Start detection on a camera (idempotent)."""
    db: Session = SessionLocal()
    try:
        cam = db.query(Camera).filter(Camera.id == camera_id).first()
        if cam is None:
            raise HTTPException(status_code=404, detail="Camera not found")
        try:
            stream_url = camera_stream_url(cam)
        except CredentialError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        zone_name = cam.zone.name if cam.zone else ""
        detection_manager.start(camera_id, stream_url, zone_name=zone_name)
        return {"started": camera_id}
    finally:
        db.close()


@router.post("/stop/{camera_id}", status_code=200)
def stop_detection(camera_id: str) -> dict:
    """Stop detection on a camera."""
    detection_manager.stop(camera_id)
    return {"stopped": camera_id}


# ── REST — query stored events ────────────────────────────────────────────

@router.get("/events/{camera_id}")
def get_events(camera_id: str, limit: int = 50) -> list[dict]:
    """Return the most recent detection events for a camera."""
    db: Session = SessionLocal()
    try:
        rows = (
            db.query(DetectionEvent)
            .filter(DetectionEvent.camera_id == camera_id)
            .order_by(DetectionEvent.detected_at.desc())
            .limit(min(limit, 200))
            .all()
        )
        return [
            {
                "id":          r.id,
                "camera_id":   r.camera_id,
                "detected_at": r.detected_at.isoformat(),
                "class":       r.object_class,
                "confidence":  r.confidence,
                "bbox":        json.loads(r.bbox) if r.bbox else None,
                "plate":       r.plate,
                "frame_size":  [r.frame_w, r.frame_h] if r.frame_w else None,
            }
            for r in rows
        ]
    finally:
        db.close()


@router.get("/plates/{camera_id}")
def get_plates(camera_id: str, limit: int = 20) -> list[dict]:
    """Return only events that had a plate reading."""
    db: Session = SessionLocal()
    try:
        rows = (
            db.query(DetectionEvent)
            .filter(
                DetectionEvent.camera_id == camera_id,
                DetectionEvent.plate.isnot(None),
                DetectionEvent.plate != "",
            )
            .order_by(DetectionEvent.detected_at.desc())
            .limit(min(limit, 100))
            .all()
        )
        return [
            {
                "id":          r.id,
                "plate":       r.plate,
                "class":       r.object_class,
                "detected_at": r.detected_at.isoformat(),
            }
            for r in rows
        ]
    finally:
        db.close()
