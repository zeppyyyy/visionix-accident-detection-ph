import unittest

from app.services.rtsp_client import (
    RtspError, basic_header, describe, digest_response, parse_challenge, parse_response, pick_challenge,
)
from tests.fake_rtsp_server import FakeRtspServer


class ParseTests(unittest.TestCase):
    def test_parse_response(self):
        raw = (b"RTSP/1.0 401 Unauthorized\r\nCSeq: 2\r\nServer: Hikvision-Webs\r\n"
               b"WWW-Authenticate: Basic realm=\"x\"\r\nWWW-Authenticate: Digest realm=\"x\", nonce=\"n\"\r\n\r\n")
        r = parse_response(raw)
        self.assertEqual((r.status, r.reason), (401, "Unauthorized"))
        self.assertEqual(r.headers["server"], "Hikvision-Webs")
        self.assertEqual(len(r.challenges), 2)

    def test_parse_response_rejects_garbage(self):
        with self.assertRaises(RtspError):
            parse_response(b"HTTP/1.1 200 OK\r\n\r\n")

    def test_parse_challenge_and_pick_prefers_digest(self):
        scheme, params = parse_challenge('Digest realm="cam", nonce="abc", qop="auth,auth-int", opaque="o"')
        self.assertEqual(scheme, "digest")
        self.assertEqual((params["realm"], params["nonce"], params["opaque"]), ("cam", "abc", "o"))
        picked = pick_challenge(['Basic realm="x"', 'Digest realm="x", nonce="n"'])
        self.assertEqual(picked[0], "digest")
        self.assertEqual(pick_challenge(['Basic realm="x"'])[0], "basic")
        self.assertIsNone(pick_challenge([]))

    def test_basic_header(self):
        self.assertEqual(basic_header("Aladdin", "open sesame"), "Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==")

    def test_digest_known_answer_rfc2617(self):
        r = digest_response("Mufasa", "Circle Of Life", "GET", "/dir/index.html",
                            "testrealm@host.com", "dcd98b7102dd2f0e8b11d0f600bfb0c093",
                            qop="auth", nc="00000001", cnonce="0a4f113b")
        self.assertEqual(r, "6629fae49393a05397450978507c4ef1")


class DescribeTests(unittest.TestCase):
    def test_open_camera_no_auth(self):
        with FakeRtspServer(paths=["/live"], auth="none", server_header="Dahua Rtsp Server") as s:
            out = describe("127.0.0.1", s.port, "/live", None, None, 3.0)
        self.assertEqual((out.status, out.auth_used, out.credentials_rejected, out.needs_auth), (200, "none", False, False))
        self.assertEqual(out.server, "Dahua Rtsp Server")

    def test_digest_ok(self):
        with FakeRtspServer(users={"admin": "p@ss:w/rd"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "p@ss:w/rd", 3.0)
        self.assertEqual((out.status, out.auth_used), (200, "digest"))

    def test_basic_ok(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/x"], auth="basic") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "pw", 3.0)
        self.assertEqual((out.status, out.auth_used), (200, "basic"))

    def test_wrong_password_is_rejected_after_one_credentialed_attempt(self):
        with FakeRtspServer(users={"admin": "right"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "wrong", 3.0)
            attempts = s.credentialed_describes
        self.assertTrue(out.credentials_rejected)
        self.assertEqual(out.status, 401)
        self.assertEqual(attempts, 1)

    def test_needs_auth_when_no_credentials_given(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", None, None, 3.0)
        self.assertTrue(out.needs_auth)
        self.assertFalse(out.credentials_rejected)

    def test_wrong_path_404(self):
        with FakeRtspServer(users={"a": "b"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/nope", "a", "b", 3.0)
        self.assertEqual(out.status, 404)
        self.assertFalse(out.credentials_rejected)

    def test_query_string_path(self):
        p = "/cam/realmonitor?channel=1&subtype=0"
        with FakeRtspServer(users={"a": "b"}, paths=[p], auth="digest") as s:
            out = describe("127.0.0.1", s.port, p, "a", "b", 3.0)
        self.assertEqual(out.status, 200)


if __name__ == "__main__":
    unittest.main()
