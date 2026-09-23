import asyncio
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.repositories.device_repository import DeviceRepository
from app.schemas.device import CameraCreate, CameraResponse, ZoneResponse
from app.services.device_service import detect_protocol, validate_stream
from app.services.detection.detection_manager import detection_manager
from app.services import kvs_service

router = APIRouter(prefix="/devices", tags=["devices"])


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
    repo = DeviceRepository(db)
    cameras = repo.list_cameras()
    return [
        CameraResponse(
            id=c.id,
            display_name=c.display_name,
            stream_url=c.stream_url,
            protocol=c.protocol,
            zone_name=c.zone.name if c.zone else "Unknown",
            status=c.status,
            created_at=c.created_at,
            kvs_status=c.kvs_status,
            kvs_channel_arn=c.kvs_channel_arn,
        )
        for c in cameras
    ]


@router.post("/cameras", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def add_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    # 1. Validate stream reachability
    ok, msg = validate_stream(payload.stream_url)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Cannot connect to stream: {msg}",
        )

    # 2. Resolve / create zone
    repo = DeviceRepository(db)
    zone = repo.get_or_create_zone(payload.purok_name)

    # 3. Persist camera
    protocol = detect_protocol(payload.stream_url)
    camera = repo.create_camera(
        display_name=payload.display_name,
        stream_url=payload.stream_url,
        protocol=protocol,
        zone_id=zone.id,
    )

    # 4. Provision its KVS signaling channel. Best-effort: a KVS failure never
    # fails camera creation (docs/aws/02_KINESIS_VIDEO_STREAMS.md) — the camera
    # is fully usable locally either way; kvs_status just records what happened
    # so it's visible instead of silently missing.
    kvs_result = kvs_service.ensure_signaling_channel(camera.id)
    repo.set_kvs_info(
        camera.id,
        status=kvs_result.status,
        arn=kvs_result.arn,
        error=kvs_result.error,
    )

    return CameraResponse(
        id=camera.id,
        display_name=camera.display_name,
        stream_url=camera.stream_url,
        protocol=camera.protocol,
        zone_name=zone.name,
        status=camera.status,
        created_at=camera.created_at,
        kvs_status=kvs_result.status,
        kvs_channel_arn=kvs_result.arn,
    )


@router.get("/cameras/{camera_id}", response_model=CameraResponse)
def get_camera(camera_id: str, db: Session = Depends(get_db)):
    repo = DeviceRepository(db)
    camera = repo.get_camera(camera_id)
    if camera is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")
    return CameraResponse(
        id=camera.id,
        display_name=camera.display_name,
        stream_url=camera.stream_url,
        protocol=camera.protocol,
        zone_name=camera.zone.name if camera.zone else "Unknown",
        status=camera.status,
        created_at=camera.created_at,
        kvs_status=camera.kvs_status,
        kvs_channel_arn=camera.kvs_channel_arn,
    )


@router.delete("/cameras/{camera_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera(camera_id: str, db: Session = Depends(get_db)):
    repo = DeviceRepository(db)
    camera = repo.get_camera(camera_id)
    channel_arn = camera.kvs_channel_arn if camera else None

    deleted = repo.delete_camera(camera_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")

    # Best-effort — camera deletion has already succeeded either way.
    kvs_service.delete_signaling_channel(camera_id, channel_arn=channel_arn)


@router.get("/cameras/{camera_id}/proxy")
async def stream_proxy(camera_id: str, db: Session = Depends(get_db)):
    """MJPEG proxy for browser display — RTSP or HTTP, AI-pipeline-backed.

    This is the single canonical browser-preview path. It reuses the same
    StreamHandler connection the detection pipeline owns (started here if not
    already running) rather than opening a second, independent capture on the
    camera — a camera device only ever has ONE active reader. Frames served
    here are raw (undecorated) JPEGs; AI detection boxes are drawn client-side
    from the separate detection WebSocket.
    """
    repo = DeviceRepository(db)
    camera = repo.get_camera(camera_id)
    if camera is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Camera not found")

    zone_name = camera.zone.name if camera.zone else ""
    detection_manager.start(camera_id, camera.stream_url, zone_name=zone_name)
    q = detection_manager.subscribe_frames(camera_id)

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
