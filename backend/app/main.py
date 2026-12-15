import asyncio
import json
import os
import time

# Force RTSP over TCP globally — prevents packet-loss stalls on UDP
# Low-latency RTSP: TCP transport + disable FFmpeg jitter buffer + short socket timeout
os.environ.setdefault(
    "OPENCV_FFMPEG_CAPTURE_OPTIONS",
    "rtsp_transport;tcp|fflags;nobuffer|flags;low_delay|max_delay;500000|stimeout;5000000",
)


from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from websockets.exceptions import ConnectionClosed
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1 import router as api_v1_router
from app.core.config import settings
from app.core.error_handlers import validation_exception_handler
from app.db.session import engine, Base, SessionLocal
from app.models import auth as _auth_models  # noqa: F401 — registers tables with Base
from app.models import evaluation as _evaluation_models  # noqa: F401 — registers tables with Base
from app.services.evaluation_recorder import evaluation_recorder
from app.models.device import Camera
from app.api.deps import websocket_user
from app.services.camera_credentials import CredentialError, camera_stream_url
from app.services.detection.detection_manager import detection_manager
from app.services.learning.online_learner import online_learner

Base.metadata.create_all(bind=engine)

# ── Idempotent column migrations (legacy — see backend/alembic/) ────────────
def _migrate() -> None:
    """Add new columns to existing tables without losing data.

    Uses ADD COLUMN IF NOT EXISTS (supported by PostgreSQL 9.6+ and SQLite 3.35+).

    Frozen as of the Alembic baseline (backend/alembic/versions/
    237e6942e097_*.py). Kept as a safety net for deployments that predate
    Alembic; do not add new columns to `new_cols` below — open an Alembic
    revision instead (`alembic revision --autogenerate -m "..."`).
    """
    new_cols = [
        ("accident_events", "status",               "TEXT DEFAULT 'pending'"),
        ("accident_events", "zone_name",            "TEXT"),
        ("accident_events", "clip_path",            "TEXT"),
        ("accident_events", "vehicle_types",        "TEXT"),
        ("accident_events", "involves_person",      "BOOLEAN NOT NULL DEFAULT FALSE"),
        ("accident_events", "confirmed_threshold",  "REAL NOT NULL DEFAULT 0.5"),
        ("accident_events", "reviewed_at",          "TIMESTAMP"),
    ]
    with engine.connect() as conn:
        for table, col, definition in new_cols:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {definition}"))
        conn.commit()

_migrate()

app = FastAPI(title="Visionix API", version="1.0.0", description="Visionix Emergency Response System API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global — a leaked password from ANY endpoint's validation error is the same
# violation. FastAPI's default RequestValidationError handler echoes the
# entire offending request body (e.g. a camera password) back in
# detail[].input; this strips that (see app/core/error_handlers.py).
app.add_exception_handler(RequestValidationError, validation_exception_handler)

app.include_router(api_v1_router)

def _start_saved_cameras() -> None:
    """Start the reader + detection pipeline for every saved camera so detection never depends on
    someone having a page open. A camera with an unreadable password is skipped and marked offline."""
    db = SessionLocal()
    try:
        for cam in db.query(Camera).all():
            zone = cam.zone.name if cam.zone else ""
            try:
                detection_manager.start(cam.id, camera_stream_url(cam), zone_name=zone)
            except CredentialError as exc:
                print(f"[startup] {cam.id}: {exc}")
                cam.status = "offline"
                db.commit()
            except Exception as exc:  # noqa: BLE001
                print(f"[startup] {cam.id}: could not start ({type(exc).__name__})")
    finally:
        db.close()


@app.on_event("startup")
async def _startup() -> None:
    loop = asyncio.get_running_loop()   # always the real serving loop
    detection_manager.set_loop(loop)
    online_learner.start()
    evaluation_recorder.start()
    await loop.run_in_executor(None, _start_saved_cameras)
    print(f"[startup] event loop set: {loop}")


@app.get("/api/v1/health", tags=["health"])
def health():
    return {"status": "ok", "service": "Visionix API"}


@app.websocket("/ws-test")
async def ws_test(websocket: WebSocket) -> None:
    await websocket.accept()
    await websocket.send_text("pong")
    await websocket.close()


# WebSocket registered directly on app to work around Starlette 0.27 nested-router bug
@app.websocket("/api/v1/detection/ws/{camera_id}")
async def detection_ws(websocket: WebSocket, camera_id: str) -> None:
    if websocket_user(websocket) is None:
        await websocket.close(code=4401)
        return
    db = SessionLocal()
    try:
        cam = db.query(Camera).filter(Camera.id == camera_id).first()
        if cam is None:
            await websocket.close(code=4004)
            return
        stream_url = camera_stream_url(cam)
        zone_name = cam.zone.name if cam.zone else ""
    finally:
        db.close()

    await websocket.accept()
    detection_manager.start(camera_id, stream_url, zone_name=zone_name)
    q = detection_manager.subscribe(camera_id)
    try:
        while True:
            payload = await q.get()
            await websocket.send_text(payload)
            if '"accidents": []' not in payload:
                sent_ms = time.time() * 1000
                emitted_ms = json.loads(payload).get("emitted_at")
                if emitted_ms:
                    evaluation_recorder.record_delivery(camera_id, sent_ms - emitted_ms)
    except (WebSocketDisconnect, ConnectionClosed):
        # Normal client-side close (tab closed, navigated away) — not an error.
        pass
    finally:
        detection_manager.unsubscribe(camera_id, q)
