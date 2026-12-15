from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()  # picks up backend/.env before Settings reads os.getenv


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./resq.db")
    STREAM_CONNECT_TIMEOUT: float = float(os.getenv("STREAM_CONNECT_TIMEOUT", "5.0"))
    DEV_MODE: bool = os.getenv("DEV_MODE", "false").lower() == "true"

    # ── Add Device / streaming (docs/superpowers/specs/2026-09-24-add-device-universal-rtsp-hd-design.md) ──
    STREAM_MAX_WIDTH: int      = int(os.getenv("STREAM_MAX_WIDTH", "1280"))      # HD cap for preview/clips/snapshots
    TILE_PREVIEW_WIDTH: int    = int(os.getenv("TILE_PREVIEW_WIDTH", "960"))     # dashboard tile preview width
    AI_MAX_FPS: float          = float(os.getenv("AI_MAX_FPS", "5"))             # per-camera AI inference rate cap
    PROBE_TIMEOUT: float       = float(os.getenv("PROBE_TIMEOUT", "30"))         # overall probe budget (seconds)
    PROBE_MAX_CONCURRENT: int  = int(os.getenv("PROBE_MAX_CONCURRENT", "3"))
    CAMERA_SECRET_KEY: "str | None" = os.getenv("CAMERA_SECRET_KEY")            # Fernet key (required in production)

    # Accident classification thresholds (0.0 – 1.0).
    # ≥ CONFIRMED  →  "confirmed"  →  Live Alerts  +  real-time notification
    # ≥ MIN        →  "pending"    →  Pending Review (human verification)
    # < MIN        →  dropped silently
    ACCIDENT_CONFIRMED_THRESHOLD: float = float(
        os.getenv("ACCIDENT_CONFIRMED_THRESHOLD", "0.60"))
    ACCIDENT_MIN_THRESHOLD: float = float(
        os.getenv("ACCIDENT_MIN_THRESHOLD", "0.25"))

    # Pre-accident clip length in seconds (saved from frame buffer on event)
    CLIP_PRE_SECONDS: float = float(os.getenv("CLIP_PRE_SECONDS", "15.0"))

    # ── AWS Kinesis Video Streams (KVS) — signaling channel provisioning ───────
    AWS_REGION: str = os.getenv("AWS_REGION", "ap-southeast-1")
    AWS_KVS_PRODUCER_ACCESS_KEY_ID: str | None = os.getenv("AWS_KVS_PRODUCER_ACCESS_KEY_ID")
    AWS_KVS_PRODUCER_SECRET_ACCESS_KEY: str | None = os.getenv("AWS_KVS_PRODUCER_SECRET_ACCESS_KEY")

    # ── AWS S3 — accident clip storage ──────────────────────────────────────────
    AWS_S3_INCIDENT_SCOPE_ACCESS_KEY_ID: str | None = os.getenv("AWS_S3_INCIDENT_SCOPE_ACCESS_KEY_ID")
    AWS_S3_INCIDENT_SCOPE_SECRET_ACCESS_KEY: str | None = os.getenv("AWS_S3_INCIDENT_SCOPE_SECRET_ACCESS_KEY")
    AWS_S3_INCIDENTS_BUCKET: str = os.getenv("AWS_S3_INCIDENTS_BUCKET", "visionix-incidents")
    AWS_S3_INCIDENTS_PREFIX: str = os.getenv("AWS_S3_INCIDENTS_PREFIX", "incidents")

    # ── Authentication ────────────────────────────────────────────────────────
    SESSION_TTL_HOURS: int   = int(os.getenv("SESSION_TTL_HOURS", "12"))
    COOKIE_SECURE: bool      = os.getenv("COOKIE_SECURE", "false").lower() == "true"
    PUBLIC_APP_URL: str      = os.getenv("PUBLIC_APP_URL", "http://localhost:5173")
    FRONTEND_ORIGINS: list[str] = [
        o.strip() for o in os.getenv(
            "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()
    ]
    SMTP_HOST: str | None     = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int            = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str | None     = os.getenv("SMTP_USER")
    SMTP_PASSWORD: str | None = os.getenv("SMTP_PASSWORD")
    SMTP_FROM: str | None     = os.getenv("SMTP_FROM")


settings = Settings()
