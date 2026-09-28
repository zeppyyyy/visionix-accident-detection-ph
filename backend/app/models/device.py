import json
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.session import Base


def _new_cam_id() -> str:
    return f"CAM-{uuid.uuid4().hex[:6].upper()}"


class Zone(Base):
    __tablename__ = "zones"

    id      = Column(Integer, primary_key=True, autoincrement=True)
    name    = Column(String(100), unique=True, nullable=False)
    cameras = relationship("Camera", back_populates="zone", lazy="select")


class Camera(Base):
    __tablename__ = "cameras"

    id           = Column(String(16), primary_key=True, default=_new_cam_id)
    display_name = Column(String(100), nullable=False)
    stream_url   = Column(String(500), nullable=False)
    protocol     = Column(String(10),  nullable=False)  # rtsp | http
    zone_id      = Column(Integer, ForeignKey("zones.id"), nullable=True)
    status       = Column(String(20),  nullable=False, default="online")
    lat          = Column(Float, nullable=True)
    lng          = Column(Float, nullable=True)
    created_at   = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    # KVS signaling channel — provisioned automatically when the camera is
    # created (see app/services/kvs_service.py). Never store AWS secret keys
    # here, only the operational metadata (docs/aws/02_KINESIS_VIDEO_STREAMS.md).
    kvs_channel_arn = Column(String(200), nullable=True)
    kvs_status      = Column(String(20),  nullable=True)   # created | exists | failed | skipped
    kvs_error       = Column(String(300), nullable=True)   # last failure reason, if any

    # Credentials are stored separately from the clean stream_url; the password is
    # Fernet-encrypted (app/services/camera_credentials.py) and never returned by the API.
    username     = Column(String(100), nullable=True)
    password_enc = Column(Text,        nullable=True)
    width        = Column(Integer,     nullable=True)   # verified main-stream resolution
    height       = Column(Integer,     nullable=True)

    zone      = relationship("Zone", back_populates="cameras")
    alerts           = relationship("Alert",          back_populates="camera", lazy="select")
    incidents        = relationship("Incident",       back_populates="camera", lazy="select")
    detection_events = relationship("DetectionEvent", back_populates="camera", lazy="select")
    accident_events  = relationship("AccidentEvent",  back_populates="camera", lazy="select")


class Responder(Base):
    __tablename__ = "responders"

    id     = Column(String(16), primary_key=True,
                    default=lambda: f"RSP-{uuid.uuid4().hex[:6].upper()}")
    name   = Column(String(100), nullable=False)
    role   = Column(String(50),  nullable=False)
    status = Column(String(20),  nullable=False, default="available")


class Alert(Base):
    __tablename__ = "alerts"

    id         = Column(String(16), primary_key=True,
                        default=lambda: f"ALT-{uuid.uuid4().hex[:6].upper()}")
    severity   = Column(String(20),  nullable=False)
    camera_id  = Column(String(16),  ForeignKey("cameras.id"), nullable=True)
    message    = Column(String(300), nullable=False)
    status     = Column(String(20),  nullable=False, default="active")
    created_at = Column(DateTime, nullable=False,
                        default=lambda: datetime.now(timezone.utc))

    camera = relationship("Camera", back_populates="alerts")


class Incident(Base):
    __tablename__ = "incidents"

    id           = Column(String(16), primary_key=True,
                          default=lambda: f"INC-{uuid.uuid4().hex[:6].upper()}")
    title        = Column(String(200), nullable=False)
    description  = Column(String(500), nullable=True)
    severity     = Column(String(20),  nullable=False)
    camera_id    = Column(String(16),  ForeignKey("cameras.id"), nullable=True)
    occurred_at  = Column(DateTime, nullable=False,
                          default=lambda: datetime.now(timezone.utc))
    response_min = Column(Float, nullable=True)
    status       = Column(String(20),  nullable=False, default="open")
    plates       = Column(String(500), nullable=True)   # JSON list
    clip         = Column(String(200), nullable=True)
    lat          = Column(Float, nullable=True)
    lng          = Column(Float, nullable=True)

    camera = relationship("Camera", back_populates="incidents")

    def plates_list(self) -> list[str]:
        if not self.plates:
            return []
        try:
            return json.loads(self.plates)
        except (ValueError, TypeError):
            return []


class DetectionEvent(Base):
    """One detected vehicle object from a single processed frame."""

    __tablename__ = "detection_events"

    id           = Column(Integer, primary_key=True, autoincrement=True)
    camera_id    = Column(String(16), ForeignKey("cameras.id"), nullable=True)
    detected_at  = Column(DateTime, nullable=False,
                          default=lambda: datetime.now(timezone.utc))
    object_class = Column(String(50),  nullable=False)   # car, motorcycle, …
    confidence   = Column(Float,       nullable=False)
    bbox         = Column(String(100), nullable=True)    # JSON [x1,y1,x2,y2]
    plate        = Column(String(50),  nullable=True)    # OCR result
    frame_w      = Column(Integer,     nullable=True)    # source frame width
    frame_h      = Column(Integer,     nullable=True)    # source frame height

    camera = relationship("Camera", back_populates="detection_events")


class AccidentEvent(Base):
    """One detected accident / collision event."""

    __tablename__ = "accident_events"

    id             = Column(Integer,      primary_key=True, autoincrement=True)
    camera_id      = Column(String(16),   ForeignKey("cameras.id"), nullable=True)
    detected_at    = Column(DateTime,     nullable=False,
                            default=lambda: datetime.now(timezone.utc))
    # "confirmed" → Live Alerts | "pending" → Pending Review
    # "rejected" | "escalated" | "cleared" | "dispatched" set by human reviewer
    status         = Column(String(20),   nullable=False, default="pending")
    zone_name      = Column(String(100),  nullable=True)
    vehicles       = Column(String(2000), nullable=True)   # JSON list of vehicle dicts
    vehicle_types  = Column(String(300),  nullable=True)   # JSON list of unique class names
    collision_bbox = Column(String(100),  nullable=True)   # JSON [x1,y1,x2,y2]
    snapshot_path  = Column(String(300),  nullable=True)
    clip_path      = Column(String(300),  nullable=True)
    confidence     = Column(Float,        nullable=False, default=0.0)
    confirmed_threshold = Column(Float,   nullable=False, default=0.5)
    involves_person     = Column(Boolean, nullable=False, default=False)
    frame_w        = Column(Integer,      nullable=True)
    frame_h        = Column(Integer,      nullable=True)
    reviewed_at    = Column(DateTime,     nullable=True)

    camera = relationship("Camera", back_populates="accident_events")
