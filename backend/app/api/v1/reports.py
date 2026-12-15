"""Reports & analytics — sourced entirely from AccidentEvent (live AI data)."""
from __future__ import annotations

import json
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.device import AccidentEvent, Camera
from app.models.evaluation import EvaluationRecord
from app.schemas.reports import (
    CameraPerf, DayPoint, IncidentRecord, ReportsData,
    PerformanceData, PerfPoint,
)

router = APIRouter(prefix="/reports", tags=["reports"])

ZONE_COLORS = {
    "Purok 1": "#008080",
    "Purok 2": "#3b82f6",
    "Purok 3": "#8b5cf6",
    "Purok 4": "#f59e0b",
}
DIST_BUCKETS = [
    {"label": "< 5m",   "max": 5,    "fill": "#34d399"},
    {"label": "5–10m",  "max": 10,   "fill": "#008080"},
    {"label": "10–15m", "max": 15,   "fill": "#f59e0b"},
    {"label": "15+ m",  "max": None, "fill": "#ef4444"},
]
_SEVERITY_MAP = {
    "confirmed":  "critical",
    "dispatched": "critical",
    "escalated":  "critical",
    "pending":    "warning",
    "cleared":    "resolved",
    "rejected":   "resolved",
}


def _range_days(range_str: str) -> int:
    return {"7D": 7, "30D": 30, "90D": 90, "1Y": 365}.get(range_str, 7)


def _period_bounds(days: int, offset: int = 0):
    now   = datetime.now(timezone.utc)
    end   = now - timedelta(days=days * offset)
    start = end  - timedelta(days=days)
    return start, end


def _format_date(dt: datetime) -> str:
    now   = datetime.now(timezone.utc)
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    diff  = (now - aware).days
    if diff == 0:
        return f"Today {aware.strftime('%H:%M')}"
    if diff == 1:
        return f"Yesterday {aware.strftime('%H:%M')}"
    return f"{aware.strftime('%b')} {aware.day} {aware.strftime('%H:%M')}"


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


def _extract_plates(event: AccidentEvent) -> list[str]:
    try:
        vehicles = json.loads(event.vehicles or "[]")
    except (ValueError, TypeError):
        return []
    return [v["plate"] for v in vehicles if isinstance(v, dict) and v.get("plate")]


def _response_min(event: AccidentEvent) -> float:
    rev = getattr(event, "reviewed_at", None)
    if not rev or not event.detected_at:
        return 0.0
    det = event.detected_at.replace(tzinfo=timezone.utc) if event.detected_at.tzinfo is None else event.detected_at
    rev = rev.replace(tzinfo=timezone.utc) if rev.tzinfo is None else rev
    return max(0.0, round((rev - det).total_seconds() / 60, 1))


def _trend_points(db: Session, start: datetime, end: datetime, days: int) -> list[DayPoint]:
    points      = []
    day_labels  = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    if days <= 30:
        current = start
        while current < end:
            nxt = current + timedelta(days=1)
            cnt = db.query(func.count(AccidentEvent.id)).filter(
                AccidentEvent.detected_at >= current,
                AccidentEvent.detected_at <  nxt,
            ).scalar() or 0
            label = day_labels[current.weekday()] if days == 7 else f"{current.month}/{current.day}"
            points.append(DayPoint(label=label, value=cnt))
            current = nxt
    else:
        # Buckets of a week (90 days or less) or a month (one year), covering the whole window.
        bucket = timedelta(weeks=1) if days <= 90 else timedelta(days=30)
        prefix = "W" if days <= 90 else "M"
        current, n = start, 1
        while current < end:
            nxt = current + bucket
            cnt = db.query(func.count(AccidentEvent.id)).filter(
                AccidentEvent.detected_at >= current,
                AccidentEvent.detected_at <  nxt,
            ).scalar() or 0
            points.append(DayPoint(label=f"{prefix}{n}", value=cnt))
            current, n = nxt, n + 1
    return points


@router.get("/data", response_model=ReportsData)
def get_reports_data(
    range: str = Query("7D", pattern="^(7D|30D|90D|1Y)$"),
    db:    Session = Depends(get_db),
):
    days          = _range_days(range)
    start,  end   = _period_bounds(days, offset=0)
    pstart, pend  = _period_bounds(days, offset=1)

    # ── Events in period ──────────────────────────────────────────────────────
    events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.detected_at >= start, AccidentEvent.detected_at < end)
        .order_by(AccidentEvent.detected_at.desc())
        .all()
    )

    incident_records = [
        IncidentRecord(
            id=str(e.id),
            title=_event_title(e),
            severity=_SEVERITY_MAP.get(e.status, "warning"),
            camera=e.camera.display_name if e.camera else (e.camera_id or "Unknown"),
            zone=e.zone_name or "Unknown",
            date=_format_date(e.detected_at),
            responseMin=_response_min(e),
            status="resolved" if e.status in ("cleared", "rejected") else "open",
            plates=_extract_plates(e),
            clip=getattr(e, "clip_path", None),
        )
        for e in events
    ]

    # ── Camera performance ────────────────────────────────────────────────────
    cameras = db.query(Camera).all()

    cam_counts: dict[str, int] = {}
    for ev in events:
        if ev.camera_id:
            cam_counts[ev.camera_id] = cam_counts.get(ev.camera_id, 0) + 1

    # One query: latest event timestamp per camera in the period
    latest_rows = (
        db.query(
            AccidentEvent.camera_id,
            func.max(AccidentEvent.detected_at).label("latest"),
        )
        .filter(AccidentEvent.detected_at >= start, AccidentEvent.detected_at < end)
        .group_by(AccidentEvent.camera_id)
        .all()
    )
    latest_per_cam: dict[str, datetime] = {r.camera_id: r.latest for r in latest_rows}

    camera_perf = [
        CameraPerf(
            name=c.display_name or c.id,
            zone=c.zone.name if c.zone else "Unknown",
            status=c.status,
            uptime={"online": 99.0, "degraded": 75.0, "offline": 0.0}.get(c.status, 99.0),
            incidents=cam_counts.get(c.id, 0),
            lastEvent=_format_date(latest_per_cam[c.id]) if c.id in latest_per_cam else "Never",
        )
        for c in cameras
    ]

    # ── Trend ─────────────────────────────────────────────────────────────────
    trend      = _trend_points(db, start,  end,  days)
    prev_trend = _trend_points(db, pstart, pend, days)

    # ── Severity breakdown ────────────────────────────────────────────────────
    def sev_counts(ev_list: list) -> dict:
        counts = {"critical": 0, "warning": 0, "resolved": 0}
        for e in ev_list:
            key = _SEVERITY_MAP.get(e.status, "warning")
            counts[key] += 1
        return counts

    severity = sev_counts(events)

    prev_events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.detected_at >= pstart, AccidentEvent.detected_at < pend)
        .all()
    )
    prev_severity = sev_counts(prev_events)

    # ── Zone activity ─────────────────────────────────────────────────────────
    zone_counts: dict[str, int] = {}
    for e in events:
        zone = e.zone_name or "Unknown"
        zone_counts[zone] = zone_counts.get(zone, 0) + 1
    zones = [
        {"name": name, "value": count, "color": ZONE_COLORS.get(name, "#6b7280")}
        for name, count in sorted(zone_counts.items(), key=lambda x: -x[1])
    ]

    # ── Response distribution (detection → human review) ──────────────────────
    resp_mins = [_response_min(e) for e in events if _response_min(e) > 0]
    dist = []
    for bucket in DIST_BUCKETS:
        if bucket["max"] is None:
            cnt = sum(1 for m in resp_mins if m >= 15)
        else:
            prev_max = {"< 5m": 0, "5–10m": 5, "10–15m": 10}.get(bucket["label"], 0)
            cnt = sum(1 for m in resp_mins if prev_max <= m < bucket["max"])
        dist.append({"label": bucket["label"], "count": cnt, "fill": bucket["fill"]})

    return ReportsData(
        incidents=incident_records,
        cameras=camera_perf,
        trend=trend,
        prevTrend=prev_trend,
        severity=severity,
        prevSeverity=prev_severity,
        zones=zones,
        responseDist=dist,
    )


# ── Detection performance metrics ─────────────────────────────────────────────

_TP_STATUSES = ("confirmed", "dispatched", "cleared", "escalated")


def _perf_counts(ev_list: list) -> tuple[int, int, int]:
    """Return (tp, fp, pending) for a list of AccidentEvent rows."""
    tp      = sum(1 for e in ev_list if e.status in _TP_STATUSES)
    fp      = sum(1 for e in ev_list if e.status == "rejected")
    pending = sum(1 for e in ev_list if e.status == "pending")
    return tp, fp, pending


def _pct(num: int, den: int) -> float | None:
    return round(num / den * 100, 1) if den > 0 else None


def _f1(prec: float | None, rec: float | None) -> float | None:
    """F1 = 2·P·R / (P+R), inputs and output in percent scale (0–100)."""
    if prec is None or rec is None or prec + rec == 0:
        return None
    return round(2 * prec * rec / (prec + rec), 1)


def _avg_response(ev_list: list) -> float | None:
    diffs = []
    for ev in ev_list:
        rev = getattr(ev, "reviewed_at", None)
        if not rev or not ev.detected_at:
            continue
        det = ev.detected_at.replace(tzinfo=timezone.utc) if ev.detected_at.tzinfo is None else ev.detected_at
        rev = rev.replace(tzinfo=timezone.utc) if rev.tzinfo is None else rev
        diffs.append((rev - det).total_seconds() / 60)
    return round(sum(diffs) / len(diffs), 1) if diffs else None


def _true_incidents(db: Session, start: datetime, end: datetime) -> int:
    row = (
        db.query(EvaluationRecord)
        .filter(EvaluationRecord.kind == "ground_truth_review",
                EvaluationRecord.recorded_at >= start, EvaluationRecord.recorded_at < end)
        .order_by(EvaluationRecord.recorded_at.desc())
        .first()
    )
    return int(row.value_number) if row and row.value_number else 0


@router.get("/performance", response_model=PerformanceData)
def get_performance(
    range: str = Query("7D", pattern="^(7D|30D|90D|1Y)$"),
    db:    Session = Depends(get_db),
):
    days          = _range_days(range)
    start,  end   = _period_bounds(days, offset=0)
    pstart, pend  = _period_bounds(days, offset=1)

    events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.detected_at >= start, AccidentEvent.detected_at < end)
        .all()
    )
    prev_events = (
        db.query(AccidentEvent)
        .filter(AccidentEvent.detected_at >= pstart, AccidentEvent.detected_at < pend)
        .all()
    )

    tp, fp, pending = _perf_counts(events)
    total           = tp + fp + pending

    # Recall needs the true number of accidents in the reviewed footage (a ground-truth review
    # record). Without one it is not measured, matching the technical evaluation.
    precision        = _pct(tp, tp + fp)
    true_incidents   = _true_incidents(db, start, end)
    recall_est       = _pct(tp, true_incidents) if true_incidents else None
    false_alarm_rate = _pct(fp, tp + fp)        # FDR: FP/(TP+FP); true FPR needs TN
    f1_score         = _f1(precision, recall_est)
    avg_rt           = _avg_response(events)

    ptp, pfp, _pp   = _perf_counts(prev_events)
    prev_true       = _true_incidents(db, pstart, pend)
    prev_prec        = _pct(ptp, ptp + pfp)
    prev_recall_est  = _pct(ptp, prev_true) if prev_true else None
    prev_far         = _pct(pfp, ptp + pfp)
    prev_f1          = _f1(prev_prec, prev_recall_est)

    # Daily/weekly precision + response-time trend
    day_labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    step       = timedelta(days=1) if days <= 30 else (timedelta(weeks=1) if days <= 90 else timedelta(days=30))
    prec_trend: list[PerfPoint] = []
    rt_trend:   list[PerfPoint] = []
    current, w = start, 1
    while current < end and w <= (13 if days <= 90 else 12):   # ~13 weekly or 12 monthly steps
        nxt = current + step
        # filter already-loaded list in Python (avoids N extra DB round-trips)
        chunk = [
            e for e in events
            if current
            <= (e.detected_at.replace(tzinfo=timezone.utc) if e.detected_at.tzinfo is None else e.detected_at)
            < nxt
        ]
        c_tp, c_fp, _ = _perf_counts(chunk)
        label = (
            day_labels[current.weekday()] if days == 7
            else f"{current.month}/{current.day}" if days <= 30
            else f"W{w}" if days <= 90 else f"M{w}"
        )
        prec_trend.append(PerfPoint(label=label, value=_pct(c_tp, c_tp + c_fp)))
        rt_trend.append(PerfPoint(label=label, value=_avg_response(chunk)))
        current = nxt
        w += 1

    return PerformanceData(
        truePositives=tp,
        falsePositives=fp,
        pending=pending,
        totalDetections=total,
        precision=precision,
        f1Score=f1_score,
        recallEst=recall_est,
        falseAlarmRate=false_alarm_rate,
        avgResponseMin=avg_rt,
        prevPrecision=prev_prec,
        prevF1Score=prev_f1,
        prevRecallEst=prev_recall_est,
        prevFalseAlarmRate=prev_far,
        precisionTrend=prec_trend,
        responseTimeTrend=rt_trend,
    )
