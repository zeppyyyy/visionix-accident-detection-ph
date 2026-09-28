"""Finding 4 regression test.

POST /detection/start/{camera_id} used to call
detection_manager.start(camera_id, cam.stream_url, ...) — the raw,
credential-free stream_url column. Since this plan (Task 7/8) moved
credentials out of stream_url into separate encrypted username/password_enc
columns, that call started every authenticated camera with NO credentials at
all. The fix uses camera_stream_url(cam), the same helper app/main.py and
app/api/v1/devices.py already use, and adds the zone_name kwarg other call
sites pass.

No test file previously existed for app/api/v1/detection.py, so this one is
new. It reuses tests/support.py's lightweight-app pattern (a real
TestClient/httpx setup is broken in this venv — see the note at the top of
support.py) rather than importing the heavy app.main module.
"""
import asyncio
import importlib
import sys
import types
import unittest
from unittest import mock

import httpx
from cryptography.fernet import Fernet
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.services import camera_credentials as cc
from tests.support import StubManager, SyncClient


def _build_detection_client():
    """Same approach as tests/support.py's build_client(), but wiring up the
    detection router (app/api/v1/detection.py) instead of the devices router,
    since that module isn't covered by support.py's helper."""
    manager = StubManager()
    stub_mod = types.ModuleType("app.services.detection.detection_manager")
    stub_mod.detection_manager = manager
    sys.modules["app.services.detection.detection_manager"] = stub_mod

    if "app.api.v1.detection" in sys.modules:
        detection_module = importlib.reload(sys.modules["app.api.v1.detection"])
    else:
        detection_module = importlib.import_module("app.api.v1.detection")

    from app.db.session import Base, get_db
    import app.models.device  # noqa: F401 (register tables)

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    app = FastAPI()
    app.include_router(detection_module.router, prefix="/api/v1")
    # app/api/v1/detection.py opens its own SessionLocal() (imported by name,
    # `from app.db.session import SessionLocal`) rather than using the get_db
    # dependency. Patch the name where it's USED (on the already-imported
    # detection_module), not where it's defined — patching
    # app.db.session.SessionLocal itself wouldn't reach this module's
    # already-bound reference, and mutating the real global sessionmaker's
    # bind in-place would leak into every other test in this process.
    detection_module.SessionLocal = Session

    return SyncClient(app), manager, Session, detection_module


class DetectionStartTests(unittest.TestCase):
    def setUp(self):
        self.key = Fernet.generate_key()
        self.p_key = mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", self.key.decode())
        self.p_key.start()
        self.addCleanup(self.p_key.stop)
        self.client, self.manager, self.Session, self.mod = _build_detection_client()

    def _make_camera(self, username=None, password=None):
        from app.models.device import Camera, Zone
        db = self.Session()
        try:
            zone = Zone(name="Purok 1")
            db.add(zone)
            db.flush()
            cam = Camera(
                display_name="Gate", stream_url="rtsp://10.0.0.5:554/live",
                protocol="rtsp", zone_id=zone.id, status="online",
                username=username,
                password_enc=cc.encrypt(password, self.key) if password else None,
            )
            db.add(cam)
            db.commit()
            db.refresh(cam)
            return cam.id
        finally:
            db.close()

    def test_start_uses_camera_stream_url_with_credentials_and_zone_name(self):
        cam_id = self._make_camera(username="admin", password="p@ss:w/rd")
        r = self.client.post("/api/v1/detection/start/{}".format(cam_id))
        self.assertEqual(r.status_code, 200, r.text)

        self.assertEqual(len(self.manager.started), 1)
        started_camera_id, started_url, started_zone = self.manager.started[0]
        self.assertEqual(started_camera_id, cam_id)
        # The regression: the raw `cam.stream_url` column never carries
        # credentials any more, so the URL passed to detection_manager.start
        # must be the authenticated one from camera_stream_url(), not the
        # bare column value.
        self.assertNotEqual(started_url, "rtsp://10.0.0.5:554/live")
        self.assertIn("admin:p%40ss%3Aw%2Frd@10.0.0.5:554", started_url)
        self.assertEqual(started_zone, "Purok 1")

    def test_start_missing_camera_is_404(self):
        r = self.client.post("/api/v1/detection/start/NOPE")
        self.assertEqual(r.status_code, 404)

    def test_start_bad_credentials_is_503_not_silent(self):
        # Corrupt the stored password by using a different key than the one
        # decrypt() will use, forcing CredentialError.
        other_key = Fernet.generate_key()
        cam_id = self._make_camera(username="admin", password="p@ss")
        with mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", other_key.decode()):
            r = self.client.post("/api/v1/detection/start/{}".format(cam_id))
        self.assertEqual(r.status_code, 503)
        self.assertEqual(len(self.manager.started), 0)


if __name__ == "__main__":
    unittest.main()
