"""Minimal blocking RTSP client: OPTIONS/DESCRIBE with Basic or Digest auth (probe use only)."""
from __future__ import annotations

import base64
import hashlib
import os
import re
import socket
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

USER_AGENT = "VisionixProbe/1.0"


class RtspError(Exception):
    pass


@dataclass
class RtspResponse:
    status: int
    reason: str
    headers: Dict[str, str]
    body: str = ""
    challenges: List[str] = field(default_factory=list)


def parse_response(raw: bytes) -> RtspResponse:
    head, _, body = raw.partition(b"\r\n\r\n")
    lines = head.decode("latin-1").split("\r\n")
    m = re.match(r"^RTSP/\d\.\d\s+(\d{3})\s*(.*)$", lines[0])
    if not m:
        raise RtspError("Not an RTSP response: {!r}".format(lines[0][:60]))
    headers: Dict[str, str] = {}
    challenges: List[str] = []
    for line in lines[1:]:
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        k, v = k.strip().lower(), v.strip()
        headers[k] = v
        if k == "www-authenticate":
            challenges.append(v)
    return RtspResponse(int(m.group(1)), m.group(2).strip(), headers, body.decode("latin-1"), challenges)


def parse_challenge(value: str) -> Tuple[str, Dict[str, str]]:
    scheme, _, rest = value.strip().partition(" ")
    params = {}
    for m in re.finditer(r'(\w+)=("([^"]*)"|[^,\s]*)', rest):
        params[m.group(1).lower()] = m.group(3) if m.group(3) is not None else m.group(2)
    return scheme.lower(), params


def pick_challenge(challenges: List[str]) -> Optional[Tuple[str, Dict[str, str]]]:
    parsed = [parse_challenge(c) for c in challenges]
    for scheme, params in parsed:
        if scheme == "digest":
            return scheme, params
    for scheme, params in parsed:
        if scheme == "basic":
            return scheme, params
    return None


def basic_header(username: str, password: str) -> str:
    return "Basic " + base64.b64encode("{}:{}".format(username, password).encode("utf-8")).decode("ascii")


def _md5(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def digest_response(username, password, method, uri, realm, nonce, qop=None, nc="00000001", cnonce=""):
    ha1 = _md5("{}:{}:{}".format(username, realm, password))
    ha2 = _md5("{}:{}".format(method, uri))
    if qop:
        return _md5("{}:{}:{}:{}:{}:{}".format(ha1, nonce, nc, cnonce, qop, ha2))
    return _md5("{}:{}:{}".format(ha1, nonce, ha2))


def digest_header(username, password, method, uri, params: Dict[str, str]) -> str:
    realm, nonce = params.get("realm", ""), params.get("nonce", "")
    qop_offered = params.get("qop", "")
    qop = "auth" if "auth" in [q.strip() for q in qop_offered.split(",")] else None
    nc, cnonce = "00000001", os.urandom(8).hex()
    response = digest_response(username, password, method, uri, realm, nonce, qop, nc, cnonce)
    parts = ['username="{}"'.format(username), 'realm="{}"'.format(realm), 'nonce="{}"'.format(nonce),
             'uri="{}"'.format(uri), 'response="{}"'.format(response)]
    if params.get("opaque"):
        parts.append('opaque="{}"'.format(params["opaque"]))
    if qop:
        parts += ["qop=auth", "nc={}".format(nc), 'cnonce="{}"'.format(cnonce)]
    return "Digest " + ", ".join(parts)


class RtspConnection:
    def __init__(self, host: str, port: int, timeout: float = 4.0) -> None:
        self._sock = socket.create_connection((host, port), timeout=timeout)
        self._sock.settimeout(timeout)
        self._cseq = 0

    def request(self, method: str, url: str, headers: Optional[Dict[str, str]] = None) -> RtspResponse:
        self._cseq += 1
        lines = ["{} {} RTSP/1.0".format(method, url), "CSeq: {}".format(self._cseq),
                 "User-Agent: {}".format(USER_AGENT)]
        for k, v in (headers or {}).items():
            lines.append("{}: {}".format(k, v))
        self._sock.sendall(("\r\n".join(lines) + "\r\n\r\n").encode("latin-1"))
        return self._read_response()

    def _read_response(self) -> RtspResponse:
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self._sock.recv(4096)
            if not chunk:
                raise RtspError("Connection closed by camera")
            buf += chunk
            if len(buf) > 65536:
                raise RtspError("Response too large")
        head, _, rest = buf.partition(b"\r\n\r\n")
        m = re.search(rb"(?i)content-length:\s*(\d+)", head)
        need = int(m.group(1)) if m else 0
        while len(rest) < need and need <= 65536:
            chunk = self._sock.recv(4096)
            if not chunk:
                break
            rest += chunk
        return parse_response(head + b"\r\n\r\n" + rest)

    def close(self) -> None:
        try:
            self._sock.close()
        except OSError:
            pass


@dataclass
class DescribeOutcome:
    status: int
    reason: str
    server: str
    auth_used: str            # "none" | "basic" | "digest"
    credentials_rejected: bool
    needs_auth: bool


def _bracket(host: str) -> str:
    return "[{}]".format(host) if ":" in host and not host.startswith("[") else host


def describe(host: str, port: int, path: str, username: Optional[str], password: Optional[str],
             timeout: float = 4.0) -> DescribeOutcome:
    """DESCRIBE `path`. Credentials are sent at most ONCE (only after a 401 challenge); a second
    401 means they were rejected and the caller must stop probing (accounts can lock)."""
    url = "rtsp://{}:{}{}".format(_bracket(host), port, path)
    conn = RtspConnection(host, port, timeout)
    try:
        server = ""
        try:
            server = conn.request("OPTIONS", url).headers.get("server", "")
        except (RtspError, OSError):
            conn.close()
            conn = RtspConnection(host, port, timeout)

        accept = {"Accept": "application/sdp"}
        resp = conn.request("DESCRIBE", url, accept)
        server = resp.headers.get("server", server)
        if resp.status != 401:
            return DescribeOutcome(resp.status, resp.reason, server, "none", False, False)

        challenge = pick_challenge(resp.challenges)
        if not username or challenge is None:
            return DescribeOutcome(401, resp.reason, server, "none", False, True)

        scheme, params = challenge
        headers = dict(accept)
        headers["Authorization"] = (basic_header(username, password or "") if scheme == "basic"
                                    else digest_header(username, password or "", "DESCRIBE", url, params))
        try:
            second = conn.request("DESCRIBE", url, headers)
        except (RtspError, OSError):
            conn.close()
            conn = RtspConnection(host, port, timeout)
            second = conn.request("DESCRIBE", url, headers)
        server = second.headers.get("server", server)
        if second.status in (401, 403):
            return DescribeOutcome(second.status, second.reason, server, scheme, True, False)
        return DescribeOutcome(second.status, second.reason, server, scheme, False, False)
    finally:
        conn.close()
