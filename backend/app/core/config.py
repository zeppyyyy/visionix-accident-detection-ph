from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()  # picks up backend/.env before Settings reads os.getenv


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./resq.db")
    STREAM_CONNECT_TIMEOUT: float = float(os.getenv("STREAM_CONNECT_TIMEOUT", "5.0"))
    DEV_MODE: bool = os.getenv("DEV_MODE", "false").lower() == "true"

    # Accident classification thresholds (0.0 – 1.0).
    # ≥ CONFIRMED  →  "confirmed"  →  Live Alerts  +  real-time notification
    # ≥ MIN        →  "pending"    →  Pending Review (human verification)
    # < MIN        →  dropped silently
    ACCIDENT_CONFIRMED_THRESHOLD: float = float(
        os.getenv("ACCIDENT_CONFIRMED_THRESHOLD", "0.60"))
    ACCIDENT_MIN_THRESHOLD: float = float(
        os.getenv("ACCIDENT_MIN_THRESHOLD", "0.25"))

    # Pre-accident clip length in seconds (saved from frame buffer on event)
    CLIP_PRE_SECONDS: float = float(os.getenv("CLIP_PRE_SECONDS", "5.0"))

    # ── RAG / Chat (Ollama + ChromaDB) ─────────────────────────────────────────
    OLLAMA_BASE_URL: str   = os.getenv("OLLAMA_BASE_URL",   "http://localhost:11434")
    OLLAMA_EMBED_MODEL: str = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
    OLLAMA_CHAT_MODEL: str  = os.getenv("OLLAMA_CHAT_MODEL",  "llama3.2")
    CHROMA_PERSIST_DIR: str = os.getenv("CHROMA_PERSIST_DIR", "./chroma_db")

    # ── AWS Kinesis Video Streams (KVS) — signaling channel provisioning ───────
    AWS_REGION: str = os.getenv("AWS_REGION", "ap-southeast-1")
    AWS_KVS_PRODUCER_ACCESS_KEY_ID: str | None = os.getenv("AWS_KVS_PRODUCER_ACCESS_KEY_ID")
    AWS_KVS_PRODUCER_SECRET_ACCESS_KEY: str | None = os.getenv("AWS_KVS_PRODUCER_SECRET_ACCESS_KEY")


settings = Settings()
