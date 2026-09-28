from typing import Optional

from sqlalchemy.orm import Session

from app.models.device import Camera, Zone


class DeviceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # ── Zones ──────────────────────────────────────────────────────────────

    def list_zones(self) -> list[Zone]:
        return self.db.query(Zone).order_by(Zone.name).all()

    def get_zone_by_name(self, name: str) -> Optional[Zone]:
        return self.db.query(Zone).filter(Zone.name == name).first()

    def get_or_create_zone(self, name: str) -> Zone:
        zone = self.get_zone_by_name(name)
        if zone is None:
            zone = Zone(name=name)
            self.db.add(zone)
            self.db.flush()  # get zone.id without committing
        return zone

    # ── Cameras ────────────────────────────────────────────────────────────

    def list_cameras(self) -> list[Camera]:
        return self.db.query(Camera).order_by(Camera.created_at.desc()).all()

    def get_camera(self, camera_id: str) -> Optional[Camera]:
        return self.db.query(Camera).filter(Camera.id == camera_id).first()

    def create_camera(
        self,
        *,
        display_name: str,
        stream_url: str,
        protocol: str,
        zone_id: Optional[int],
        username: Optional[str] = None,
        password_enc: Optional[str] = None,
        width: Optional[int] = None,
        height: Optional[int] = None,
    ) -> Camera:
        camera = Camera(
            display_name=display_name,
            stream_url=stream_url,
            protocol=protocol,
            zone_id=zone_id,
            username=username,
            password_enc=password_enc,
            width=width,
            height=height,
        )
        self.db.add(camera)
        self.db.commit()
        self.db.refresh(camera)
        return camera

    def update_camera_status(self, camera_id: str, status: str) -> None:
        camera = self.get_camera(camera_id)
        if camera is None or camera.status == status:
            return
        camera.status = status
        self.db.commit()

    def set_kvs_info(
        self,
        camera_id: str,
        *,
        status: str,
        arn: Optional[str] = None,
        error: Optional[str] = None,
    ) -> None:
        camera = self.get_camera(camera_id)
        if camera is None:
            return
        camera.kvs_status = status
        camera.kvs_channel_arn = arn
        camera.kvs_error = error
        self.db.commit()

    def delete_camera(self, camera_id: str) -> bool:
        camera = self.get_camera(camera_id)
        if camera is None:
            return False

        # Null out camera_id on related records so historical data is preserved
        from app.models.device import Alert, Incident, DetectionEvent, AccidentEvent
        for model in (Alert, Incident, DetectionEvent, AccidentEvent):
            self.db.query(model).filter(
                model.camera_id == camera_id  # type: ignore[attr-defined]
            ).update({"camera_id": None}, synchronize_session=False)

        self.db.delete(camera)
        self.db.commit()
        return True
