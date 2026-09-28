import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from cryptography.fernet import Fernet

from app.services import camera_credentials as cc


class CryptoTests(unittest.TestCase):
    def test_roundtrip(self):
        key = Fernet.generate_key()
        token = cc.encrypt("p@ss:w/rd", key)
        self.assertNotIn("p@ss", token)
        self.assertEqual(cc.decrypt(token, key), "p@ss:w/rd")

    def test_wrong_key_raises(self):
        token = cc.encrypt("secret", Fernet.generate_key())
        with self.assertRaises(cc.CredentialError):
            cc.decrypt(token, Fernet.generate_key())

    def test_garbage_token_raises(self):
        with self.assertRaises(cc.CredentialError):
            cc.decrypt("not-a-token", Fernet.generate_key())

    def test_dev_key_file_generated_once(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / ".camera_key"
            with mock.patch.object(cc, "KEY_FILE", path), mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", None):
                t = cc.encrypt("x")
                self.assertTrue(path.exists())
                first = path.read_bytes()
                self.assertEqual(cc.decrypt(t), "x")
                cc.encrypt("y")
                self.assertEqual(path.read_bytes(), first)

    def test_env_key_wins_over_file(self):
        key = Fernet.generate_key()
        with mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", key.decode()):
            self.assertEqual(cc.decrypt(cc.encrypt("v")), "v")
            self.assertEqual(cc.decrypt(cc.encrypt("v"), key), "v")


class StreamUrlTests(unittest.TestCase):
    def test_assembles_encoded_credentials(self):
        key = Fernet.generate_key()
        cam = SimpleNamespace(stream_url="rtsp://10.0.0.5:554/Streaming/Channels/101",
                              username="admin", password_enc=cc.encrypt("p@ss:w/rd", key))
        self.assertEqual(cc.camera_stream_url(cam, key),
                         "rtsp://admin:p%40ss%3Aw%2Frd@10.0.0.5:554/Streaming/Channels/101")

    def test_no_credentials_returns_clean_url(self):
        cam = SimpleNamespace(stream_url="rtsp://10.0.0.5:554/live", username=None, password_enc=None)
        self.assertEqual(cc.camera_stream_url(cam), "rtsp://10.0.0.5:554/live")

    def test_username_only(self):
        cam = SimpleNamespace(stream_url="rtsp://h:554/x", username="viewer", password_enc=None)
        self.assertEqual(cc.camera_stream_url(cam), "rtsp://viewer@h:554/x")

    def test_undecryptable_password_raises(self):
        cam = SimpleNamespace(stream_url="rtsp://h:554/x", username="u",
                              password_enc=cc.encrypt("p", Fernet.generate_key()))
        with self.assertRaises(cc.CredentialError):
            cc.camera_stream_url(cam, Fernet.generate_key())


if __name__ == "__main__":
    unittest.main()
