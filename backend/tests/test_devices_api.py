import json
import unittest
from unittest import mock

from cryptography.fernet import Fernet

from app.services import camera_credentials as cc
from app.services.camera_probe import ProbeResult
from tests.support import build_client


def ok_result(url="rtsp://10.0.0.5:554/Streaming/Channels/101", w=1920, h=1080):
    return ProbeResult(True, "ok", "Connected", url_clean=url, width=w, height=h)


class DevicesApiTests(unittest.TestCase):
    def setUp(self):
        self.client, self.manager, self.Session, self.mod = build_client()
        self.key = Fernet.generate_key()
        self.p_key = mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", self.key.decode())
        self.p_key.start()
        self.p_kvs = mock.patch.object(
            self.mod.kvs_service, "ensure_signaling_channel",
            return_value=mock.Mock(status="skipped", arn=None, error=None))
        self.p_kvs.start()

    def tearDown(self):
        self.p_key.stop()
        self.p_kvs.stop()

    def _create(self, **extra):
        body = dict(display_name="Gate", purok_name="Purok 1", protocol="rtsp", host="10.0.0.5",
                    username="admin", password="p@ss:w/rd", brand="auto")
        body.update(extra)
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result()):
            return self.client.post("/api/v1/devices/cameras", json=body)

    def test_create_stores_clean_url_and_encrypted_password_and_never_returns_password(self):
        r = self._create()
        self.assertEqual(r.status_code, 201, r.text)
        data = r.json()
        self.assertEqual(data["stream_url"], "rtsp://10.0.0.5:554/Streaming/Channels/101")
        self.assertTrue(data["has_credentials"])
        self.assertEqual((data["width"], data["height"]), (1920, 1080))
        self.assertNotIn("p@ss", r.text)
        self.assertNotIn("password", data)
        db = self.Session()
        try:
            from app.models.device import Camera
            cam = db.query(Camera).first()
            self.assertEqual(cam.username, "admin")
            self.assertNotIn("p@ss", cam.password_enc)
            self.assertEqual(cc.decrypt(cam.password_enc, self.key), "p@ss:w/rd")
            self.assertNotIn("admin", cam.stream_url)
        finally:
            db.close()

    def test_create_starts_pipeline_with_authenticated_url(self):
        self._create()
        self.assertEqual(len(self.manager.started), 1)
        self.assertIn("admin:p%40ss%3Aw%2Frd@10.0.0.5:554", self.manager.started[0][1])

    def test_list_and_get_never_leak_credentials(self):
        cam_id = self._create().json()["id"]
        listed = self.client.get("/api/v1/devices/cameras")
        single = self.client.get("/api/v1/devices/cameras/{}".format(cam_id))
        for resp in (listed, single):
            self.assertEqual(resp.status_code, 200)
            self.assertNotIn("p@ss", resp.text)
            self.assertNotIn("admin:", resp.text)

    def test_probe_failure_returns_422_with_stage(self):
        bad = ProbeResult(False, "auth", "The camera rejected the username or password.", "Check them.")
        with mock.patch.object(self.mod, "probe_camera", return_value=bad):
            r = self.client.post("/api/v1/devices/cameras", json=dict(
                display_name="x", purok_name="P", host="10.0.0.9", username="a", password="b"))
        self.assertEqual(r.status_code, 422)
        self.assertEqual(r.json()["detail"]["stage"], "auth")

    def test_legacy_full_url_is_split(self):
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result("rtsp://10.0.0.9:554/live")) as probe:
            r = self.client.post("/api/v1/devices/cameras", json=dict(
                display_name="Old", purok_name="P", stream_url="rtsp://viewer:pa@ss@10.0.0.9/live"))
        self.assertEqual(r.status_code, 201, r.text)
        req = probe.call_args[0][0]
        self.assertEqual((req.host, req.username, req.password, req.path), ("10.0.0.9", "viewer", "pa@ss", "/live"))
        self.assertNotIn("pa@ss", r.text)

    def test_missing_host_is_422(self):
        r = self.client.post("/api/v1/devices/cameras", json=dict(display_name="x", purok_name="P"))
        self.assertEqual(r.status_code, 422)

    def test_probe_endpoint_returns_200_with_result(self):
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result()):
            r = self.client.post("/api/v1/devices/cameras/probe", json=dict(host="10.0.0.5", username="a", password="b"))
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["ok"])
        self.assertNotIn('"b"', json.dumps(r.json()))

    def test_delete_stops_pipeline(self):
        cam_id = self._create().json()["id"]
        with mock.patch.object(self.mod.kvs_service, "delete_signaling_channel"):
            r = self.client.delete("/api/v1/devices/cameras/{}".format(cam_id))
        self.assertEqual(r.status_code, 204)
        self.assertIn(cam_id, self.manager.stopped)


if __name__ == "__main__":
    unittest.main()
