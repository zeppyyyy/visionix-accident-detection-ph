from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.device import Camera, Incident, Zone
from app.schemas.reports import MapCamera, MapIncident, MapZone

router = APIRouter(prefix="/map", tags=["map"])


def _human_time(dt: datetime) -> str:
    now   = datetime.now(timezone.utc)
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    diff  = now - aware
    mins  = int(diff.total_seconds() / 60)
    if mins < 60:
        return f"{mins}m ago"
    hours = mins // 60
    if hours < 24:
        return f"{hours}h ago"
    days = hours // 24
    return f"{days}d ago"


@router.get("/cameras", response_model=list[MapCamera])
def get_cameras(db: Session = Depends(get_db)):
    cameras = db.query(Camera).all()
    return [
        MapCamera(
            id=c.id,
            name=c.display_name or c.id,
            zone=c.zone.name if c.zone else "Unknown",
            status=c.status,
            lat=c.lat,
            lng=c.lng,
            streamUrl=c.stream_url,
            protocol=c.protocol,
        )
        for c in cameras
    ]


@router.get("/incidents", response_model=list[MapIncident])
def get_incidents(db: Session = Depends(get_db)):
    incidents = db.query(Incident).order_by(Incident.occurred_at.desc()).all()
    return [
        MapIncident(
            id=i.id,
            title=i.title,
            description=i.description,
            severity=i.severity,
            camera=i.camera.display_name if i.camera else (i.camera_id or "Unknown"),
            lat=i.lat if i.lat is not None else (i.camera.lat if i.camera else None),
            lng=i.lng if i.lng is not None else (i.camera.lng if i.camera else None),
            time=_human_time(i.occurred_at),
            active=i.status == "open",
        )
        for i in incidents
    ]


@router.get("/zones", response_model=list[MapZone])
def get_zones(db: Session = Depends(get_db)):
    zones = db.query(Zone).all()
    return [
        MapZone(id=z.id, name=z.name, camera_count=len(z.cameras))
        for z in zones
    ]
