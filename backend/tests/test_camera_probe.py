import re
import socket
import threading
import unittest
from unittest import mock

from app.services import camera_probe as cp
from app.services.camera_probe import ProbeRequest, probe_camera
from tests.fake_rtsp_server import FakeRtspServer


def sizes_reader(table):
    """frame_reader stub: table maps a URL path -> (w, h) or None."""
    def reader(url, timeout):
        path = re.sub(r"^rtsp://[^/]+", "", url)
        return table.get(path)
    return reader


def req(port, **kw):
    base = dict(protocol="rtsp", host="127.0.0.1", port=port, username="admin", password="pw", brand="auto")
    base.update(kw)
    return ProbeRequest(**base)


class ProbeTests(unittest.TestCase):
    def test_auto_finds_hikvision_main(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/Streaming/Channels/101"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({"/Streaming/Channels/101": (1920, 1080)}))
        self.assertTrue(r.ok)
        self.assertEqual((r.stage, r.width, r.height), ("ok", 1920, 1080))
        self.assertEqual(r.url_clean, "rtsp://127.0.0.1:{}/Streaming/Channels/101".format(s.port))
        self.assertNotIn("pw", str(r.to_dict()))

    def test_wrong_password_stops_after_one_credentialed_describe(self):
        with FakeRtspServer(users={"admin": "right"}, paths=["/Streaming/Channels/101"]) as s:
            r = probe_camera(req(s.port, password="wrong"), frame_reader=sizes_reader({}))
            attempts = s.credentialed_describes
        self.assertFalse(r.ok)
        self.assertEqual(r.stage, "auth")
        self.assertIn("rejected", r.message.lower())
        self.assertEqual(attempts, 1)

    def test_requires_credentials_when_none_given(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/live"]) as s:
            r = probe_camera(req(s.port, username=None, password=None), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "auth"))
        self.assertIn("username", r.message.lower())

    def test_no_known_path(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/weird/path"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "path"))
        self.assertGreater(len(r.tried), 5)

    def test_live_path_but_no_video(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/stream1"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({"/stream1": None}))
        self.assertEqual((r.ok, r.stage), (False, "decode"))

    def test_user_sub_path_upgraded_to_larger_main(self):
        table = {"/Streaming/Channels/101": (1920, 1080), "/Streaming/Channels/102": (640, 360)}
        with FakeRtspServer(users={"admin": "pw"}, paths=list(table)) as s:
            r = probe_camera(req(s.port, path="/Streaming/Channels/102"), frame_reader=sizes_reader(table))
        self.assertTrue(r.ok)
        self.assertTrue(r.upgraded_from_sub)
        self.assertEqual((r.width, r.height), (1920, 1080))
        self.assertTrue(r.url_clean.endswith("/Streaming/Channels/101"))

    def test_user_sub_path_kept_when_main_missing(self):
        table = {"/Streaming/Channels/102": (640, 360)}
        with FakeRtspServer(users={"admin": "pw"}, paths=list(table)) as s:
            r = probe_camera(req(s.port, path="/Streaming/Channels/102"), frame_reader=sizes_reader(table))
        self.assertTrue(r.ok)
        self.assertFalse(r.upgraded_from_sub)
        self.assertTrue(r.url_clean.endswith("/Streaming/Channels/102"))
        self.assertIn("low", r.hint.lower())

    def test_connection_refused(self):
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()
        r = probe_camera(req(port), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "tcp"))
        self.assertIn("closed", r.message.lower())

    def test_dns_failure(self):
        r = probe_camera(ProbeRequest(protocol="rtsp", host="no-such-host.invalid", port=554),
                         frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "dns"))

    def test_metadata_address_blocked(self):
        r = probe_camera(ProbeRequest(protocol="rtsp", host="169.254.169.254", port=554),
                         frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "input"))

    def test_bad_input(self):
        self.assertEqual(probe_camera(ProbeRequest(protocol="rtsp", host="  ")).stage, "input")
        self.assertEqual(probe_camera(ProbeRequest(protocol="rtsp", host="h", port=70000)).stage, "input")

    def test_busy_when_all_slots_taken(self):
        sem = threading.BoundedSemaphore(1)
        sem.acquire()
        with mock.patch.object(cp, "_probe_slots", sem), mock.patch.object(cp, "SLOT_WAIT_SECONDS", 0.05):
            r = probe_camera(ProbeRequest(protocol="rtsp", host="127.0.0.1", port=554))
        self.assertEqual((r.ok, r.stage), (False, "busy"))

    def test_http_camera_only_needs_reachable_port(self):
        srv = socket.socket()
        srv.bind(("127.0.0.1", 0))
        srv.listen(1)
        port = srv.getsockname()[1]
        try:
            r = probe_camera(ProbeRequest(protocol="http", host="127.0.0.1", port=port, path="/stream"),
                             frame_reader=sizes_reader({}))
        finally:
            srv.close()
        self.assertTrue(r.ok)
        self.assertEqual(r.url_clean, "http://127.0.0.1:{}/stream".format(port))


if __name__ == "__main__":
    unittest.main()
