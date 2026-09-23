import re
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator

_RTSP_RE = re.compile(r"^rtsp://", re.IGNORECASE)
_HTTP_RE = re.compile(r"^https?://", re.IGNORECASE)


class CameraCreate(BaseModel):
    display_name: str
    stream_url: str
    purok_name: str

    @field_validator("display_name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Camera name cannot be empty")
        return v

    @field_validator("purok_name")
    @classmethod
    def purok_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Purok name cannot be empty")
        return v

    @field_validator("stream_url")
    @classmethod
    def valid_stream_url(cls, v: str) -> str:
        v = v.strip()
        if not (_RTSP_RE.match(v) or _HTTP_RE.match(v)):
            raise ValueError("Stream URL must start with rtsp://, http://, or https://")
        return v


class CameraResponse(BaseModel):
    id: str
    display_name: str
    stream_url: str
    protocol: str
    zone_name: str
    status: str
    created_at: datetime
    kvs_status: Optional[str] = None       # created | exists | failed | skipped
    kvs_channel_arn: Optional[str] = None

    model_config = {"from_attributes": True}


class ZoneResponse(BaseModel):
    id: int
    name: str
    camera_count: int

    model_config = {"from_attributes": True}
