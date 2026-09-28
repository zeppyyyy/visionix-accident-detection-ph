import unittest

from app.services.camera_credentials import split_legacy_credentials


class LegacySplitTests(unittest.TestCase):
    def test_rtsp_with_credentials(self):
        self.assertEqual(split_legacy_credentials("rtsp://admin:pa@ss@10.0.0.9/live"),
                         ("rtsp://10.0.0.9:554/live", "admin", "pa@ss"))

    def test_already_clean(self):
        self.assertEqual(split_legacy_credentials("rtsp://10.0.0.9:8554/live"),
                         ("rtsp://10.0.0.9:8554/live", None, None))

    def test_http_with_credentials(self):
        self.assertEqual(split_legacy_credentials("http://u:p@192.168.1.5:81/stream"),
                         ("http://192.168.1.5:81/stream", "u", "p"))

    def test_unparseable_is_left_alone(self):
        self.assertEqual(split_legacy_credentials("not a url ::"), ("not a url ::", None, None))


if __name__ == "__main__":
    unittest.main()
