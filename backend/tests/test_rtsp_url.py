import unittest

from app.services.rtsp_url import (
    ParsedStreamUrl, build_stream_url, normalize_path, parse_stream_url,
    redact_url, strip_credentials,
)


class BuildTests(unittest.TestCase):
    def test_basic_defaults(self):
        self.assertEqual(build_stream_url("rtsp", "192.168.1.20"), "rtsp://192.168.1.20:554/")

    def test_credentials_are_percent_encoded(self):
        url = build_stream_url("rtsp", "10.0.0.5", 554, "adm in", "p@ss:w/rd#1", "/Streaming/Channels/101")
        self.assertEqual(url, "rtsp://adm%20in:p%40ss%3Aw%2Frd%231@10.0.0.5:554/Streaming/Channels/101")

    def test_username_without_password(self):
        self.assertEqual(build_stream_url("rtsp", "h", 554, "user", None, "/x"), "rtsp://user@h:554/x")

    def test_ipv6_is_bracketed(self):
        self.assertEqual(build_stream_url("rtsp", "fe80::1", 8554, None, None, "/s"), "rtsp://[fe80::1]:8554/s")

    def test_query_string_kept(self):
        self.assertEqual(
            build_stream_url("rtsp", "h", 554, None, None, "cam/realmonitor?channel=1&subtype=0"),
            "rtsp://h:554/cam/realmonitor?channel=1&subtype=0",
        )

    def test_empty_host_rejected(self):
        with self.assertRaises(ValueError):
            build_stream_url("rtsp", "  ")

    def test_http_default_port(self):
        self.assertEqual(build_stream_url("http", "cam.local", None, None, None, "/stream"), "http://cam.local:80/stream")


class NormalizePathTests(unittest.TestCase):
    def test_leading_slash_and_collapse(self):
        self.assertEqual(normalize_path("Streaming//Channels///101"), "/Streaming/Channels/101")

    def test_empty_is_root(self):
        self.assertEqual(normalize_path("  "), "/")
        self.assertEqual(normalize_path(None), "/")

    def test_query_untouched(self):
        self.assertEqual(normalize_path("/a//b?x=1//2"), "/a/b?x=1//2")


class ParseTests(unittest.TestCase):
    def test_full_url(self):
        p = parse_stream_url("rtsp://admin:12345@192.168.1.64:554/Streaming/Channels/101")
        self.assertEqual(p, ParsedStreamUrl("rtsp", "192.168.1.64", 554, "admin", "12345", "/Streaming/Channels/101"))

    def test_at_sign_in_password_splits_at_last_at(self):
        p = parse_stream_url("rtsp://admin:pa@ss@10.0.0.9/live")
        self.assertEqual((p.username, p.password, p.host, p.port, p.path), ("admin", "pa@ss", "10.0.0.9", 554, "/live"))

    def test_percent_encoded_credentials_decoded(self):
        p = parse_stream_url("rtsp://a%20b:p%40ss%3A1@h:8554/x")
        self.assertEqual((p.username, p.password, p.port), ("a b", "p@ss:1", 8554))

    def test_colon_in_password_kept(self):
        p = parse_stream_url("rtsp://user:pa:ss@h/x")
        self.assertEqual((p.username, p.password), ("user", "pa:ss"))

    def test_missing_scheme_gets_default(self):
        p = parse_stream_url("192.168.1.20:8554/stream1")
        self.assertEqual((p.scheme, p.host, p.port, p.path), ("rtsp", "192.168.1.20", 8554, "/stream1"))

    def test_ipv6_with_port(self):
        p = parse_stream_url("rtsp://[fe80::1]:8554/s")
        self.assertEqual((p.host, p.port, p.path), ("fe80::1", 8554, "/s"))

    def test_no_path_becomes_root(self):
        self.assertEqual(parse_stream_url("rtsp://h").path, "/")

    def test_http_scheme(self):
        p = parse_stream_url("http://192.168.1.5:81/stream")
        self.assertEqual((p.scheme, p.port), ("http", 81))

    def test_whitespace_trimmed(self):
        self.assertEqual(parse_stream_url("  rtsp://h/x \n").host, "h")

    def test_invalid_port(self):
        with self.assertRaises(ValueError):
            parse_stream_url("rtsp://h:99999/x")
        with self.assertRaises(ValueError):
            parse_stream_url("rtsp://h:abc/x")

    def test_empty_rejected(self):
        with self.assertRaises(ValueError):
            parse_stream_url("   ")

    def test_roundtrip_with_build(self):
        url = build_stream_url("rtsp", "10.1.2.3", 554, "u@x", "p/w", "/cam/realmonitor?channel=1&subtype=0")
        p = parse_stream_url(url)
        self.assertEqual((p.username, p.password, p.host, p.port, p.path),
                         ("u@x", "p/w", "10.1.2.3", 554, "/cam/realmonitor?channel=1&subtype=0"))


class RedactTests(unittest.TestCase):
    def test_redacts_credentials(self):
        self.assertEqual(redact_url("open rtsp://admin:p@ss@10.0.0.1:554/x failed"), "open rtsp://***@10.0.0.1:554/x failed")

    def test_leaves_clean_urls(self):
        self.assertEqual(redact_url("rtsp://10.0.0.1:554/x"), "rtsp://10.0.0.1:554/x")

    def test_none_safe(self):
        self.assertEqual(redact_url(None), "")

    def test_strip_credentials(self):
        self.assertEqual(strip_credentials("rtsp://a:b@h:8554/x?y=1"), "rtsp://h:8554/x?y=1")


if __name__ == "__main__":
    unittest.main()
