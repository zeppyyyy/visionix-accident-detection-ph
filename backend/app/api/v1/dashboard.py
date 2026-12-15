"""Dashboard metrics — sourced entirely from AccidentEvent (live AI data)."""
from __future__ import annotations

import json
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.device import AccidentEvent, Camera, DetectionEvent, Responder
from app.schemas.reports import (
    AlertResponse, DashboardMetrics, PendingResponse, ResponderResponse,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

# Events still requiring attention (dispatched = handled, not counted as unresolved)
_ACTIVE_STATUSES   = ("confirmed", "escalated")
# Events that have been closed out
_RESOLVED_STATUSES = ("cleared",)
# All statuses where a human made a decision (used for accuracy)
_REVIEWED_STATUSES = ("confirmed", "dispatched", "cleared", "rejected", "escalated")


def _mins_ago(dt: datetime) -> float:
    now   = datetime.now(timezone.utc)
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    return max(0.0, (now - aware).total_seconds() / 60)


def _event_title(event: AccidentEvent) -> str:
    try:
        types = json.loads(event.vehicle_types or "[]")
    except (ValueError, TypeError):
        types = []
    if not types:
        return "Vehicle Collision"
    if len(types) == 1:
        return f"{types[0].title()} Incident"
    a, b = types[0], types[1]
    if a == "person" or b == "person":
        other = b if a == "person" else a
        return f"Person-{other.title()} Collision"
    return f"{a.title()}-{b.title()} Collision"


def _day_counts(
    db: Session,
    days: int,
    statuses: tuple[str, ...] | None = None,
) -> list[int]:
    now    = datetime.now(timezone.utc)
    counts = []
    for i in range(days - 1, -1, -1):
        start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        end   = start + timedelta(days=1)
        q = db.query(func.count(AccidentEvent.id)).filter(
            AccidentEvent.detected_at >= start,
            AccidentEvent.detected_at <  end,
        )
        if statuses:
            q = q.filter(AccidentEvent.status.in_(statuses))
        counts.append(q.scalar() or 0)
    return counts


def _accuracy_trend(db: Session, days: int = 7) -> list[float | None]:
    now   = datetime.now(timezone.utc)
    trend = []
    for i in range(days - 1, -1, -1):
        start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        end   = start + timedelta(days=1)
        reviewed = db.query(func.count(AccidentEvent.id)).filter(
            AccidentEvent.detected_at >= start,
            AccidentEvent.detected_at <  end,
            AccidentEvent.status.in_(_REVIEWED_STATUSES),
        ).scalar() or 0
        rejected = db.query(func.count(AccidentEvent.id)).filter(
            AccidentEvent.detected_at >= start,
            AccidentEvent.detected_at <  end,
            AccidentEvent.status == "rejected",
        ).scalar() or 0
        trend.append(round((1 - rejected / reviewed) * 100, 1) if reviewed else None)
    return trend


def _detections_by_day(db: Session, days: int) -> list[int]:
    now    = datetime.now(timezone.utc)
    counts = []
    for i in range(days - 1, -1, -1):
        start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        end   = start + timedelta(days=1)
        counts.append(db.query(func.count(DetectionEvent.id)).filter(
            DetectionEvent.detected_at >= start,
            DetectionEvent.detected_at <  end,
        ).scalar() or 0)
    return counts


@router.get("/metrics", response_model=DashboardMetrics)
def get_metrics(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)

    active   = db.query(func.count(AccidentEvent.id)).filter(
        AccidentEvent.status.in_(_ACTIVE_STATUSES)
    ).scalar() or 0

    start_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    resolved = db.query(func.count(AccidentEvent.id)).filter(
        AccidentEvent.status.in_(_RESOLVED_STATUSES),
        AccidentEvent.detected_at >= start_of_month,
    ).scalar() or 0

    camera_online  = db.query(func.count(Camera.id)).filter(Camera.status == "online").scalar()  or 0
    camera_offline = db.query(func.count(Camera.id)).filter(Camera.status == "offline").scalar() or 0

    # Accuracy: based on human reviews (confirmed vs rejected)
    total_reviewed = db.query(func.count(AccidentEvent.id)).filter(
        AccidentEvent.status.in_(_REVIEWED_STATUSES)
    ).scalar() or 0
    total_rejected = db.query(func.count(AccidentEvent.id)).filter(
        AccidentEvent.status == "rejected"
    ).scalar() or 0
    fp_rate  = round(total_rejected / total_reviewed * 100, 1) if total_reviewed else 0.0
    accuracy = round(100.0 - fp_rate, 1)

    # Response time: minutes from detection to human review
    reviewed_rows = db.query(AccidentEvent).filter(
        AccidentEvent.reviewed_at.isnot(None),
        AccidentEvent.detected_at.isnot(None),
    ).all()
    if reviewed_rows:
        diffs = []
        for ev in reviewed_rows:
            det = ev.detected_at.replace(tzinfo=timezone.utc) if ev.detected_at.tzinfo is None else ev.detected_at
            rev = ev.reviewed_at.replace(tzinfo=timezone.utc) if ev.reviewed_at.tzinfo is None else ev.reviewed_at
            diffs.append((rev - det).total_seconds() / 60)
        avg_response = round(sum(diffs) / len(diffs), 1)
        avg_res_hrs  = round(avg_response / 60, 2)
    else:
        avg_response = 0.0
        avg_res_hrs  = 0.0

    incidents_by_day = _day_counts(db, 7)
    resolved_by_day  = _day_counts(db, 7, statuses=_RESOLVED_STATUSES)
    response_trend   = [float(v) for v in incidents_by_day]
    accuracy_trend   = _accuracy_trend(db, 7)
    total_events     = db.query(func.count(AccidentEvent.id)).scalar() or 0

    last_event = db.query(AccidentEvent).order_by(AccidentEvent.detected_at.desc()).first()
    if last_event and last_event.detected_at:
        aware = last_event.detected_at.replace(tzinfo=timezone.utc) \
            if last_event.detected_at.tzinfo is None else last_event.detected_at
        last_days_ago = (now - aware).days
    else:
        last_days_ago = 999

    return DashboardMetrics(
        activeAccidents=active,
        resolvedCases=resolved,
        cameraOnline=camera_online,
        cameraOffline=camera_offline,
        detectionAccuracy=f"{accuracy:.1f}%",
        avgResponseMin=avg_response,
        avgResponseDelta=0.0,
        responseTrend=response_trend,
        incidentsByDay=incidents_by_day,
        lastIncidentDaysAgo=last_days_ago,
        resolvedByDay=resolved_by_day,
        avgResolutionHrs=avg_res_hrs,
        detectionEvents=total_events,
        falsePositiveRate=fp_rate,
        accuracyTrend=accuracy_trend,
        detectionsByDay=_detections_by_day(db, 7),
    )


@router.get("/alerts", response_model=list[AlertResponse])
def get_alerts(db: Session = Depends(get_db)):
    events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.status.in_(_ACTIVE_STATUSES))
        .order_by(AccidentEvent.detected_at.desc())
        .limit(20)
        .all()
    )
    return [
        AlertResponse(
            id=str(e.id),
            severity="critical",
            camera=e.camera.display_name if e.camera else (e.camera_id or "Unknown"),
            message=_event_title(e),
            minsAgo=round(_mins_ago(e.detected_at), 1),
        )
        for e in events
    ]


@router.get("/responders", response_model=list[ResponderResponse])
def get_responders(db: Session = Depends(get_db)):
    return db.query(Responder).order_by(Responder.name).all()


@router.get("/pending", response_model=list[PendingResponse])
def get_pending(db: Session = Depends(get_db)):
    events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.status == "pending")
        .order_by(AccidentEvent.detected_at.desc())
        .limit(20)
        .all()
    )
    return [
        PendingResponse(
            id=str(e.id),
            camera=e.camera.display_name if e.camera else (e.camera_id or "Unknown"),
            type=_event_title(e),
            minsAgo=round(_mins_ago(e.detected_at), 1),
        )
        for e in events
    ]
