from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Integer, String, Text

from app.db.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class PipelineMinute(Base):
    """Per-camera, per-minute counters from the live detection pipeline."""

    __tablename__ = "pipeline_minutes"

    id                  = Column(Integer, primary_key=True, autoincrement=True)
    camera_id           = Column(String(16), nullable=False, index=True)
    minute              = Column(DateTime, nullable=False, index=True)
    frames              = Column(Integer, nullable=False, default=0)
    processing_ms_sum   = Column(Float, nullable=False, default=0.0)
    alerts_emitted      = Column(Integer, nullable=False, default=0)
    alert_latency_ms_sum = Column(Float, nullable=False, default=0.0)
    alerts_delivered    = Column(Integer, nullable=False, default=0)
    delivery_ms_sum     = Column(Float, nullable=False, default=0.0)
    vehicle_crops       = Column(Integer, nullable=False, default=0)
    plate_reads         = Column(Integer, nullable=False, default=0)


class CameraStatusEvent(Base):
    """A camera changed between online and offline."""

    __tablename__ = "camera_status_events"

    id         = Column(Integer, primary_key=True, autoincrement=True)
    camera_id  = Column(String(16), nullable=False, index=True)
    status     = Column(String(10), nullable=False)
    changed_at = Column(DateTime, nullable=False, default=_utcnow, index=True)


class PlateRead(Base):
    """A plate text read by the live pipeline, optionally checked by a reviewer."""

    __tablename__ = "plate_reads"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    camera_id   = Column(String(16), nullable=False, index=True)
    read_at     = Column(DateTime, nullable=False, default=_utcnow, index=True)
    plate_text  = Column(String(16), nullable=False)
    crop_width  = Column(Integer, nullable=False)
    true_plate  = Column(String(16), nullable=True)
    verified_at = Column(DateTime, nullable=True)


class EvaluationRecord(Base):
    """A manually recorded test result or a missed incident, with its test conditions."""

    __tablename__ = "evaluation_records"

    id           = Column(Integer, primary_key=True, autoincrement=True)
    kind         = Column(String(30), nullable=False, index=True)  # detection_distance | missed_incident | other
    label        = Column(String(200), nullable=False)
    value_number = Column(Float, nullable=True)
    unit         = Column(String(20), nullable=True)
    conditions   = Column(Text, nullable=True)
    recorded_at  = Column(DateTime, nullable=False, default=_utcnow, index=True)
