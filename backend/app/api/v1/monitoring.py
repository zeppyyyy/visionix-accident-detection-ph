from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.device import Alert
from app.schemas.reports import MonitoringAlert

router = APIRouter(prefix="/monitoring", tags=["monitoring"])


@router.get("/alerts", response_model=list[MonitoringAlert])
def get_alerts(db: Session = Depends(get_db)):
    alerts = (
        db.query(Alert)
        .filter(Alert.status == "active")
        .order_by(Alert.created_at.desc())
        .all()
    )
    return [
        MonitoringAlert(
            id=a.id,
            camera=a.camera.display_name if a.camera else (a.camera_id or "Unknown"),
            type=a.message,
            severity=a.severity if a.severity in ("critical", "warning") else "warning",
            detectedAt=a.created_at.strftime("%H:%M"),
        )
        for a in alerts
    ]
