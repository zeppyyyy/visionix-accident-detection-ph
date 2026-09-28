"""Finding 1 regression test: StreamHandler must not re-encode an already
percent-encoded, authenticated URL from camera_stream_url().

Before the fix, StreamHandler._loop() ran every RTSP stream_url through the
old _sanitize_rtsp_url() helper, which percent-encoded the password a SECOND
time (camera_credentials.camera_stream_url() already encodes it once). A
password like "p@ss!1" became "p%40ss%211" (correct, from camera_stream_url)
and then "p%2540ss%2521" (broken, after the second pass) — no camera accepts
that, so every authenticated camera silently retried forever with a bad
password.
"""
import types
import unittest
from unittest import mock

from cryptography.fernet import Fernet

from app.services import camera_credentials as cc
from app.services.detection import stream_handler as sh


class _StopLoop(Exception):
    """Raised by FakeCapture.open() to break out of StreamHandler._loop()
    deterministically, on the very first attempt, without any real I/O,
    threading, or sleep()."""


class FakeCapture:
    """Stand-in for cv2.VideoCapture that records the URL passed to open()."""

    last_url = None

    def __init__(self, *a, **k):
        pass

    def set(self, *a, **k):
        pass

    def open(self, url, backend):
        FakeCapture.last_url = url
        raise _StopLoop()

    def isOpened(self):
        return False

    def release(self):
        pass


def _fake_camera(stream_url, username=None, password=None, key=None):
    """A minimal stand-in for the Camera ORM model — camera_stream_url() only
    reads .stream_url, .username and .password_enc via getattr()."""
    cam = types.SimpleNamespace()
    cam.stream_url = stream_url
    cam.username = username
    cam.password_enc = cc.encrypt(password, key) if password else None
    return cam


class StreamHandlerUrlTests(unittest.TestCase):
    def setUp(self):
        self.key = Fernet.generate_key()
        self.p_key = mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", self.key.decode())
        self.p_key.start()
        self.addCleanup(self.p_key.stop)
        FakeCapture.last_url = None

    def _opened_url_for(self, camera_stream_url_result: str) -> str:
        """Run StreamHandler._loop() one iteration with cv2.VideoCapture mocked
        out, and return the URL it actually tried to open."""
        handler = sh.StreamHandler(
            camera_id="cam1",
            stream_url=camera_stream_url_result,
            on_frame=lambda f: None,
        )
        handler._running = True
        with mock.patch.object(sh.cv2, "VideoCapture", FakeCapture):
            with self.assertRaises(_StopLoop):
                handler._loop()
        return FakeCapture.last_url

    def test_not_double_encoded_for_special_char_password(self):
        cam = _fake_camera("rtsp://10.0.0.5:554/Streaming/Channels/101",
                            username="admin", password="p@ss!1:2/3%4", key=self.key)
        expected = cc.camera_stream_url(cam, self.key)

        # Sanity: camera_stream_url really did percent-encode once (this is
        # the correctly-encoded URL StreamHandler must be given verbatim).
        self.assertIn("p%40ss%211%3A2%2F3%254", expected)

        opened = self._opened_url_for(expected)

        self.assertEqual(opened, expected)
        # The regression: a second encoding pass re-encodes the '%' from the
        # first pass, turning e.g. "%40" into "%2540" and "%21" into "%2521"
        # (the exact "p%2540ss%2521-style garbage" the finding describes).
        # A single, correct encoding pass never produces "%25" followed by
        # another two hex digits that themselves decode to a percent-encoded
        # triplet's second '%'.
        self.assertNotIn("%2540", opened)
        self.assertNotIn("%2521", opened)
        self.assertNotIn("%253A", opened)
        self.assertNotIn("%252F", opened)

    def test_ipv6_brackets_survive(self):
        cam = _fake_camera("rtsp://[2001:db8::1]:554/live",
                            username="admin", password="p@ss", key=self.key)
        expected = cc.camera_stream_url(cam, self.key)
        self.assertTrue(expected.startswith("rtsp://admin:p%40ss@[2001:db8::1]:554/"))

        opened = self._opened_url_for(expected)

        self.assertEqual(opened, expected)
        self.assertIn("[2001:db8::1]", opened)


if __name__ == "__main__":
    unittest.main()
