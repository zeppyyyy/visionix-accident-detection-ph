from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import require_admin, require_roles
from app.db.session import get_db
from app.models.auth import ROLE_ADMIN, ROLE_RESPONDER
from app.models.device import AccidentEvent
from app.models.evaluation import CameraStatusEvent, EvaluationRecord, PipelineMinute, PlateRead
from app.services import evaluation_metrics as em

router = APIRouter(prefix="/evaluation", tags=["evaluation"])

TP_STATUSES = ("confirmed", "dispatched", "escalated")
FP_STATUSES = ("rejected",)


class RecordIn(BaseModel):
    kind:         Literal["detection_distance", "ground_truth_review", "other"]
    label:        str = Field(..., min_length=1, max_length=200)
    value_number: Optional[float] = None
    unit:         Optional[str] = Field(None, max_length=20)
    conditions:   Optional[str] = Field(None, max_length=2000)


class RecordOut(BaseModel):
    id:           int
    kind:         str
    label:        str
    value_number: Optional[float]
    unit:         Optional[str]
    conditions:   Optional[str]
    recorded_at:  datetime


class VerifyIn(BaseModel):
    true_plate: str = Field(..., min_length=1, max_length=16)


class PlateOut(BaseModel):
    id:          int
    camera_id:   str
    read_at:     datetime
    plate_text:  str
    crop_width:  int
    true_plate:  Optional[str]
    verified:    bool


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _metric(key, group, label, value, unit, source, note, measured_note=None):
    measured = value is not None
    return {
        "key": key, "group": group, "label": label,
        "value": value, "unit": unit,
        "status": "measured" if measured else "not_measured",
        "source": source,
        "note": measured_note if measured and measured_note else note,
    }


def _pipeline_totals(db: Session, since: datetime):
    row = db.query(
        func.coalesce(func.sum(PipelineMinute.frames), 0),
        func.coalesce(func.sum(PipelineMinute.processing_ms_sum), 0.0),
        func.coalesce(func.sum(PipelineMinute.alerts_emitted), 0),
        func.coalesce(func.sum(PipelineMinute.alert_latency_ms_sum), 0.0),
        func.coalesce(func.sum(PipelineMinute.alerts_delivered), 0),
        func.coalesce(func.sum(PipelineMinute.delivery_ms_sum), 0.0),
        func.coalesce(func.sum(PipelineMinute.vehicle_crops), 0),
        func.coalesce(func.sum(PipelineMinute.plate_reads), 0),
        func.count(PipelineMinute.id),
        func.min(PipelineMinute.minute),
    ).filter(PipelineMinute.minute >= since).one()
    keys = ["frames", "proc_ms", "alerts", "alert_ms", "delivered", "delivery_ms", "crops", "plates", "rows", "first"]
    out = {k: float(v) if k.endswith("_ms") else int(v) for k, v in zip(keys[:-1], row[:-1])}
    out["first"] = row[-1]
    return out


def _stability(db: Session, since: datetime, now: datetime):
    events = db.query(CameraStatusEvent).filter(CameraStatusEvent.changed_at >= since) \
        .order_by(CameraStatusEvent.camera_id, CameraStatusEvent.changed_at).all()
    reconnects, outage_s, outages = 0, 0.0, 0
    first_seen = events[0].changed_at if events else None
    by_cam: dict[str, list] = {}
    for e in events:
        by_cam.setdefault(e.camera_id, []).append(e)
    for evs in by_cam.values():
        went_down = None
        for e in evs:
            if e.status == "offline" and went_down is None:
                went_down = e.changed_at
            elif e.status == "online" and went_down is not None:
                reconnects += 1
                outage_s += (e.changed_at - went_down).total_seconds()
                outages += 1
                went_down = None
    return reconnects, outage_s, outages, len(by_cam), first_seen


@router.get("/summary")
def summary(days: int = Query(30, ge=1, le=365), db: Session = Depends(get_db)):
    now = _utcnow()
    since = now - timedelta(days=days)

    events = db.query(AccidentEvent.status, func.count(AccidentEvent.id)) \
        .filter(AccidentEvent.detected_at >= since).group_by(AccidentEvent.status).all()
    counts = {s: c for s, c in events}
    tp = sum(counts.get(s, 0) for s in TP_STATUSES)
    fp = sum(counts.get(s, 0) for s in FP_STATUSES)

    review = db.query(EvaluationRecord).filter(
        EvaluationRecord.kind == "ground_truth_review", EvaluationRecord.recorded_at >= since
    ).order_by(EvaluationRecord.recorded_at.desc()).first()
    true_incidents = int(review.value_number) if review and review.value_number else 0

    prec = em.precision(tp, fp)
    rec = em.recall(tp, true_incidents)
    f = em.f1(prec, rec)

    pipe = _pipeline_totals(db, since)
    proc_latency = em.mean(pipe["alert_ms"], pipe["alerts"])
    fps = em.ratio(pipe["frames"], pipe["rows"] * 60.0)
    per_frame_ms = em.mean(pipe["proc_ms"], pipe["frames"])
    transmit = em.mean(pipe["delivery_ms"], pipe["delivered"])
    read_rate = em.ratio(pipe["plates"], pipe["crops"])

    verified = db.query(PlateRead).filter(PlateRead.read_at >= since, PlateRead.verified_at.isnot(None)).all()
    correct = [p for p in verified if p.true_plate and p.true_plate.upper() == p.plate_text.upper()]
    plate_acc = em.ratio(len(correct), len(verified))
    buckets = []
    for label, _lo, _hi in em.PLATE_BUCKETS:
        rows = [p for p in verified if em.plate_bucket(p.crop_width) == label]
        ok = [p for p in rows if p.true_plate and p.true_plate.upper() == p.plate_text.upper()]
        buckets.append({"label": label, "verified": len(rows), "correct": len(ok),
                        "accuracy": em.ratio(len(ok), len(rows))})

    reconnects, outage_s, outages, cams, first_seen = _stability(db, since, now)
    # Only time after logging started can be judged; earlier time is not counted as connected.
    observed_s = (now - first_seen).total_seconds() if first_seen else 0.0
    availability = em.ratio(max(observed_s - outage_s, 0.0), observed_s) if cams and observed_s > 0 else None

    uptime_s = (now - pipe["first"]).total_seconds() if pipe["first"] else 0.0
    metrics = [
        _metric("precision", "Detection quality", "Precision", None if prec is None else prec * 100, "%",
                "Reviewed alerts: confirmed ÷ (confirmed + rejected)",
                "Needs human-reviewed alerts. Confirm or reject alerts on the Alerts page.",
                f"{tp} confirmed, {fp} rejected"),
        _metric("false_alarm_ratio", "Detection quality", "False-alarm ratio",
                None if em.ratio(fp, tp + fp) is None else em.ratio(fp, tp + fp) * 100, "%",
                "Reviewed alerts: rejected ÷ (confirmed + rejected)",
                "Needs human-reviewed alerts."),
        _metric("false_positive_rate", "Detection quality", "False-positive rate", None, "%",
                "Needs true negatives: frames with no accident, checked by a person",
                "Not measured. Requires a reviewed set of accident-free footage with the same frame count."),
        _metric("recall", "Detection quality", "Recall", None if rec is None else rec * 100, "%",
                "Confirmed accidents ÷ true accidents in reviewed footage",
                "Record a ground-truth review (true accidents in the footage) under Test records."),
        _metric("f1", "Detection quality", "F1-score",
                None if f is None else f * 100, "%", "2 × precision × recall ÷ (precision + recall)",
                "Needs precision and recall."),
        _metric("accuracy", "Detection quality", "Accuracy", None, "%",
                "Needs true negatives as well as true positives",
                "Not measured. Requires a full ground-truth set (accidents and accident-free frames)."),
        _metric("detection_latency", "Timing", "Detection latency (frame → alert)",
                proc_latency, "ms", "Pipeline timing from processing start to alert emitted",
                "No alerts emitted in this period.",
                "Processing latency measured on the server. Camera capture delay is not included."),
        _metric("processing_fps", "Timing", "Processing frame rate", fps, "fps",
                "AI-processed frames ÷ monitored seconds",
                "No frames processed in this period. Starts once a camera is monitored.",
                f"{pipe['frames']} frames processed"),
        _metric("per_frame_time", "Timing", "Processing time per frame", per_frame_ms, "ms",
                "Mean detection + collision + plate step per processed frame",
                "No frames processed in this period."),
        _metric("alert_transmission", "Timing", "Alert transmission time", transmit, "ms",
                "Server emit → WebSocket send completed",
                "No alerts delivered yet. Open Monitoring to receive them.",
                "Server-side. Browser rendering time is not included."),
        _metric("plate_read_rate", "ALPR", "Plate read rate", None if read_rate is None else read_rate * 100, "%",
                "Plates read ÷ vehicles large enough to read",
                "No vehicles large enough to read yet."),
        _metric("plate_accuracy", "ALPR", "Plate recognition accuracy",
                None if plate_acc is None else plate_acc * 100, "%",
                "Verified reads: correct ÷ verified",
                "Verify plate reads in the Plate verification list."),
        _metric("video_stability", "Video", "Video transmission stability",
                None if availability is None else availability * 100, "%",
                "Time connected ÷ observed time, from camera status changes",
                "No camera status recorded yet.",
                f"{cams} camera(s), observed since {first_seen:%d %b %H:%M} UTC. Short windows overstate stability."
                if first_seen else None),
        _metric("reconnects", "Video", "Stream reconnects", reconnects if cams else None, "count",
                "Offline → online transitions per camera",
                "No camera status recorded yet.",
                f"{reconnects} reconnect(s) since {first_seen:%d %b %H:%M} UTC" if first_seen else None),
        _metric("system_uptime", "Uptime", "System uptime",
                None if pipe["rows"] == 0 or uptime_s <= 0 else min(em.ratio(pipe["rows"] * 60.0, uptime_s) * 100, 100.0), "%",
                "Monitored minutes ÷ observed minutes",
                "No pipeline data yet.",
                "Pipeline availability, not the server process uptime."),
    ]

    records = db.query(EvaluationRecord).filter(EvaluationRecord.recorded_at >= since) \
        .order_by(EvaluationRecord.recorded_at.desc()).limit(200).all()

    return {
        "generated_at": now.isoformat(),
        "days": days,
        "metrics": metrics,
        "plate_buckets": buckets,
        "detection_distance": [
            {"id": r.id, "label": r.label, "value": r.value_number, "unit": r.unit,
             "conditions": r.conditions, "recorded_at": r.recorded_at.isoformat()}
            for r in records if r.kind == "detection_distance"
        ],
        "outages": {"count": outages, "total_seconds": round(outage_s, 1), "cameras": cams},
    }


@router.get("/records", response_model=list[RecordOut])
def list_records(days: int = Query(365, ge=1, le=3650), db: Session = Depends(get_db)):
    since = _utcnow() - timedelta(days=days)
    rows = db.query(EvaluationRecord).filter(EvaluationRecord.recorded_at >= since) \
        .order_by(EvaluationRecord.recorded_at.desc()).all()
    return rows


@router.post("/records", response_model=RecordOut, status_code=status.HTTP_201_CREATED)
def create_record(payload: RecordIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = EvaluationRecord(kind=payload.kind, label=payload.label.strip(), value_number=payload.value_number,
                           unit=payload.unit, conditions=payload.conditions, recorded_at=_utcnow())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _plate_out(p: PlateRead) -> PlateOut:
    return PlateOut(id=p.id, camera_id=p.camera_id, read_at=p.read_at, plate_text=p.plate_text,
                    crop_width=p.crop_width, true_plate=p.true_plate, verified=p.verified_at is not None)


@router.get("/plate-reads", response_model=list[PlateOut])
def list_plate_reads(unverified: bool = Query(True), limit: int = Query(50, ge=1, le=200),
                     user=Depends(require_roles(ROLE_ADMIN, ROLE_RESPONDER)), db: Session = Depends(get_db)):
    q = db.query(PlateRead)
    if unverified:
        q = q.filter(PlateRead.verified_at.is_(None))
    rows = q.order_by(PlateRead.read_at.desc()).limit(limit).all()
    return [_plate_out(r) for r in rows]


@router.patch("/plate-reads/{read_id}", response_model=PlateOut)
def verify_plate(read_id: int, payload: VerifyIn, user=Depends(require_roles(ROLE_ADMIN, ROLE_RESPONDER)),
                 db: Session = Depends(get_db)):
    row = db.query(PlateRead).filter(PlateRead.id == read_id).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plate read not found")
    row.true_plate = payload.true_plate.strip().upper()
    row.verified_at = _utcnow()
    db.commit()
    return _plate_out(row)
