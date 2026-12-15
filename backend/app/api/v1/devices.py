import asyncio
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.config import settings
from app.db.session import SessionLocal, get_db
from app.repositories.device_repository import DeviceRepository
from app.schemas.device import CameraCreate, CameraResponse, ProbeRequestSchema, ZoneResponse
from app.services import kvs_service
from app.services.camera_credentials import CredentialError, camera_stream_url, encrypt
from app.services.camera_probe import ProbeRequest, ProbeResult, probe_camera
from app.services.detection.detection_manager import detection_manager
from app.services.rtsp_url import build_stream_url, strip_credentials

router = APIRouter(prefix="/devices", tags=["devices"])


def _probe_request(p: ProbeRequestSchema) -> ProbeRequest:
    return ProbeRequest(protocol=p.protocol, host=p.host or "", port=p.port, username=p.username,
                        password=p.password, brand=p.brand, path=p.path, channel=p.channel)


def _to_response(camera, zone_name: Optional[str] = None, kvs_status=None, kvs_arn=None) -> CameraResponse:
    return CameraResponse(
        id=camera.id,
        display_name=camera.display_name,
        stream_url=strip_credentials(camera.stream_url),
        protocol=camera.protocol,
        zone_name=zone_name if zone_name is not None else (camera.zone.name if camera.zone else "Unknown"),
        status=camera.status,
        created_at=camera.created_at,
        has_credentials=bool(getattr(camera, "username", None)),
        width=getattr(camera, "width", None),
        height=getattr(camera, "height", None),
        kvs_status=kvs_status if kvs_status is not None else camera.kvs_status,
        kvs_channel_arn=kvs_arn if kvs_arn is not None else camera.kvs_channel_arn,
    )


@router.get("/zones", response_model=List[ZoneResponse])
def list_zones(db: Session = Depends(get_db)):
    repo = DeviceRepository(db)
    zones = repo.list_zones()
    return [
        ZoneResponse(id=z.id, name=z.name, camera_count=len(z.cameras))
        for z in zones
    ]


@router.get("/cameras", response_model=List[CameraResponse])
def list_cameras(db: Session = Depends(get_db)):
    return [_to_response(c) for c in DeviceRepository(db).list_cameras()]


@router.post("/cameras/probe", dependencies=[Depends(require_admin)])
def probe(payload: ProbeRequestSchema):
    """Test a camera without saving it. Always HTTP 200; `ok`/`stage`/`message`/`hint` say what happened."""
    return probe_camera(_probe_request(payload)).to_dict()


@router.post("/cameras", response_model=CameraResponse, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(require_admin)])
def add_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    # 1. Verify against the real camera (server-side: the browser can never skip this)
    if settings.DEV_MODE:
        result = ProbeResult(
            ok=True, stage="ok", message="DEV_MODE — probe skipped",
            url_clean=build_stream_url(payload.protocol, payload.host, payload.port, None, None, payload.path or "/"),
        )
    else:
        result = probe_camera(_probe_request(payload))
    if not result.ok:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"stage": result.stage, "message": result.message, "hint": result.hint},
        )

    # 2. Resolve / create zone
    repo = DeviceRepository(db)
    zone = repo.get_or_create_zone(payload.purok_name)

    # 3. Persist: clean URL + separately-stored, encrypted credentials
    camera = repo.create_camera(
        display_name=payload.display_name,
        stream_url=result.url_clean,
        protocol=payload.protocol,
        zone_id=zone.id,
        username=payload.username or None,
        password_enc=encrypt(payload.password) if (payload.username and payload.password) else None,
        width=result.width,
        height=result.height,
    )

    # 4. Provision its KVS signaling channel (best-effort; never fails camera creation)
    kvs_result = kvs_service.ensure_signaling_channel(camera.id)
    repo.set_kvs_info(camera.id, status=kvs_result.status, arn=kvs_result.arn, error=kvs_result.error)

    # 5. Start streaming/detection right away (always-on)
    try:
        detection_manager.start(camera.id, camera_stream_url(camera), zone_name=zone.name)
    except CredentialError:
        pass  # surfaced as offline by the stream layer; creation itself succeeded

    return _to_response(camera, zone_name=zone.name, kvs_status=kvs_result.status, kvs_arn=kvs_result.arn)


@router.get("/cameras/{camera_id}", response_model=CameraResponse)
def get_camera(camera_id: str, db: Session = Depends(get_db)):
    repo = DeviceRepository(db)
    camera = repo.get_camera(camera_id)
    if camera is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")
    return _to_response(camera)


@router.delete("/cameras/{camera_id}", status_code=status.HTTP_204_NO_CONTENT,
               dependencies=[Depends(require_admin)])
def delete_camera(camera_id: str, db: Session = Depends(get_db)):
    repo = DeviceRepository(db)
    camera = repo.get_camera(camera_id)
    channel_arn = camera.kvs_channel_arn if camera else None

    detection_manager.stop(camera_id)
    deleted = repo.delete_camera(camera_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")

    # Best-effort — camera deletion has already succeeded either way.
    kvs_service.delete_signaling_channel(camera_id, channel_arn=channel_arn)


@router.get("/cameras/{camera_id}/proxy")
async def stream_proxy(camera_id: str, w: Optional[int] = Query(None, ge=160, le=7680)):
    """MJPEG proxy for browser display — RTSP or HTTP, AI-pipeline-backed.

    This is the single canonical browser-preview path. It reuses the same
    StreamHandler connection the detection pipeline owns (started here if not
    already running) rather than opening a second, independent capture on the
    camera — a camera device only ever has ONE active reader. Frames served
    here are raw (undecorated) JPEGs; AI detection boxes are drawn client-side
    from the separate detection WebSocket.

    Opens its own short-lived DB session for the camera lookup only — the
    StreamingResponse below can stay open for as long as the tile is on
    screen, and a `Depends(get_db)` session would stay checked out of the
    pool for that whole time, starving every other request of a connection.
    """
    db = SessionLocal()
    try:
        repo = DeviceRepository(db)
        camera = repo.get_camera(camera_id)
        if camera is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")
        zone_name = camera.zone.name if camera.zone else ""
        try:
            url = camera_stream_url(camera)
        except CredentialError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    finally:
        db.close()

    detection_manager.start(camera_id, url, zone_name=zone_name)
    q = detection_manager.subscribe_frames(camera_id, w)

    async def generate():
        try:
            while True:
                try:
                    jpeg_bytes = await asyncio.wait_for(q.get(), timeout=60.0)
                except asyncio.TimeoutError:
                    break
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n\r\n"
                    + jpeg_bytes
                    + b"\r\n"
                )
        finally:
            detection_manager.unsubscribe_frames(camera_id, q)

    return StreamingResponse(
        generate(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── WebRTC (WHEP) proxy ──────────────────────────────────────────────────────
# MediaMTX's WebRTC listener is bound to 127.0.0.1 only — it is never reachable
# directly from the LAN. Every viewer must go through this router instead, which
# already requires Depends(get_current_user) for the whole devices_router — the
# same "backend authorization before a viewer session is permitted" rule the
# MJPEG proxy above follows.
_MEDIAMTX_WEBRTC = "http://127.0.0.1:8889"


@router.post("/cameras/{camera_id}/webrtc/whep")
async def webrtc_whep_offer(camera_id: str, request: Request) -> Response:
    sdp_offer = await request.body()
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.post(
                f"{_MEDIAMTX_WEBRTC}/{camera_id}/whep",
                content=sdp_offer,
                headers={"Content-Type": "application/sdp"},
                timeout=15.0,
            )
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                                 detail=f"WebRTC relay unavailable: {exc}") from exc

    headers = {}
    location = resp.headers.get("location")
    if location:
        session_id = location.rstrip("/").rsplit("/", 1)[-1]
        headers["Location"] = f"/api/v1/devices/cameras/{camera_id}/webrtc/whep/{session_id}"
    return Response(content=resp.content, status_code=resp.status_code,
                     media_type="application/sdp", headers=headers)


@router.delete("/cameras/{camera_id}/webrtc/whep/{session_id}", status_code=204)
async def webrtc_whep_end(camera_id: str, session_id: str) -> Response:
    async with httpx.AsyncClient() as client:
        try:
            await client.delete(f"{_MEDIAMTX_WEBRTC}/{camera_id}/whep/{session_id}", timeout=10.0)
        except httpx.HTTPError:
            pass   # best-effort teardown — the session also expires server-side on its own
    return Response(status_code=204)
