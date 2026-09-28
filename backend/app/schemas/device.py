from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator, model_validator

from app.services.rtsp_url import parse_stream_url


class ProbeRequestSchema(BaseModel):
    protocol: str = "rtsp"
    stream_url: Optional[str] = None      # legacy / "paste full URL"
    host: Optional[str] = None
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    brand: str = "auto"
    path: Optional[str] = None
    channel: int = 1

    @field_validator("protocol")
    @classmethod
    def valid_protocol(cls, v: str) -> str:
        v = (v or "rtsp").strip().lower()
        if v == "https":
            v = "http"
        if v not in ("rtsp", "http"):
            raise ValueError("Protocol must be rtsp or http")
        return v

    @model_validator(mode="after")
    def merge_url_into_fields(self):
        """A pasted full URL fills any field the user did not set explicitly."""
        if self.stream_url and self.stream_url.strip():
            try:
                p = parse_stream_url(self.stream_url, default_scheme=self.protocol)
            except ValueError as exc:
                raise ValueError("Stream URL is not valid: {}".format(exc))
            if p.scheme not in ("rtsp", "http", "https"):
                raise ValueError("Stream URL must start with rtsp://, http://, or https://")
            self.protocol = "rtsp" if p.scheme == "rtsp" else "http"
            self.host = self.host or p.host
            self.port = self.port or p.port
            self.username = self.username or p.username
            self.password = self.password or p.password
            if not (self.path and self.path.strip()):
                self.path = p.path
        if not (self.host and self.host.strip()):
            raise ValueError("Enter the camera's IP address / host (or a full stream URL)")
        return self


class CameraCreate(ProbeRequestSchema):
    display_name: str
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


class CameraResponse(BaseModel):
    id: str
    display_name: str
    stream_url: str                        # clean URL — never contains credentials
    protocol: str
    zone_name: str
    status: str
    created_at: datetime
    has_credentials: bool = False
    width: Optional[int] = None
    height: Optional[int] = None
    kvs_status: Optional[str] = None       # created | exists | failed | skipped
    kvs_channel_arn: Optional[str] = None

    model_config = {"from_attributes": True}


class ZoneResponse(BaseModel):
    id: int
    name: str
    camera_count: int

    model_config = {"from_attributes": True}
