"""A tiny fake RTSP server for tests: OPTIONS + DESCRIBE with none/basic/digest auth."""
import base64
import re
import socket
import threading

from app.services.rtsp_client import digest_response

SDP = "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=Fake\r\nm=video 0 RTP/AVP 96\r\na=rtpmap:96 H264/90000\r\n"
REALM, NONCE = "fake", "abc123nonce"


class FakeRtspServer:
    def __init__(self, users=None, paths=None, auth="digest", server_header="Fake RTSP Server"):
        self.users = dict(users or {})
        self.paths = set(paths or [])
        self.auth = auth
        self.server_header = server_header
        self.describes = []          # [(path, had_authorization_header)]
        self.port = 0
        self._sock = None
        self._stop = threading.Event()

    @property
    def credentialed_describes(self):
        return sum(1 for _, a in self.describes if a)

    def start(self):
        s = socket.socket()
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(("127.0.0.1", 0))
        s.listen(16)
        s.settimeout(0.2)
        self._sock = s
        self.port = s.getsockname()[1]
        threading.Thread(target=self._accept_loop, daemon=True).start()
        return self.port

    def stop(self):
        self._stop.set()
        try:
            self._sock.close()
        except Exception:
            pass

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, *exc):
        self.stop()

    def _accept_loop(self):
        while not self._stop.is_set():
            try:
                conn, _ = self._sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            threading.Thread(target=self._serve, args=(conn,), daemon=True).start()

    def _serve(self, conn):
        conn.settimeout(2.0)
        buf = b""
        try:
            while not self._stop.is_set():
                while b"\r\n\r\n" not in buf:
                    chunk = conn.recv(4096)
                    if not chunk:
                        return
                    buf += chunk
                head, _, buf = buf.partition(b"\r\n\r\n")
                self._handle(conn, head.decode("latin-1"))
        except (socket.timeout, OSError):
            pass
        finally:
            conn.close()

    def _handle(self, conn, head):
        lines = head.split("\r\n")
        method, url, _ = lines[0].split(" ", 2)
        headers = {}
        for line in lines[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()
        cseq = headers.get("cseq", "0")
        path = re.sub(r"^rtsp://[^/]+", "", url)
        if method == "OPTIONS":
            self._send(conn, 200, "OK", cseq, {"Public": "OPTIONS, DESCRIBE"})
        elif method == "DESCRIBE":
            self._describe(conn, url, path, headers, cseq)
        else:
            self._send(conn, 405, "Method Not Allowed", cseq)

    def _challenge(self):
        if self.auth == "basic":
            return 'Basic realm="{}"'.format(REALM)
        return 'Digest realm="{}", nonce="{}", qop="auth"'.format(REALM, NONCE)

    def _valid(self, authz, url):
        scheme, _, rest = authz.partition(" ")
        if scheme.lower() == "basic" and self.auth == "basic":
            try:
                user, _, pw = base64.b64decode(rest).decode().partition(":")
            except Exception:
                return False
            return self.users.get(user) == pw
        if scheme.lower() == "digest" and self.auth == "digest":
            params = {m.group(1).lower(): (m.group(3) if m.group(3) is not None else m.group(2))
                      for m in re.finditer(r'(\w+)=("([^"]*)"|[^,\s]*)', rest)}
            user = params.get("username", "")
            if user not in self.users:
                return False
            expected = digest_response(
                user, self.users[user], "DESCRIBE", params.get("uri", url), REALM, NONCE,
                qop=params.get("qop"), nc=params.get("nc", ""), cnonce=params.get("cnonce", ""),
            )
            return params.get("response") == expected
        return False

    def _describe(self, conn, url, path, headers, cseq):
        authz = headers.get("authorization")
        self.describes.append((path, bool(authz)))
        if self.auth != "none":
            if not authz or not self._valid(authz, url):
                return self._send(conn, 401, "Unauthorized", cseq, {"WWW-Authenticate": self._challenge()})
        if path in self.paths:
            return self._send(conn, 200, "OK", cseq, {"Content-Type": "application/sdp"}, SDP)
        return self._send(conn, 404, "Not Found", cseq)

    def _send(self, conn, code, reason, cseq, extra=None, body=""):
        lines = ["RTSP/1.0 {} {}".format(code, reason), "CSeq: {}".format(cseq),
                 "Server: {}".format(self.server_header)]
        for k, v in (extra or {}).items():
            lines.append("{}: {}".format(k, v))
        lines.append("Content-Length: {}".format(len(body)))
        conn.sendall(("\r\n".join(lines) + "\r\n\r\n" + body).encode("latin-1"))
