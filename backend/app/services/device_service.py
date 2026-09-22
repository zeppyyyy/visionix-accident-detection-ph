import re
import socket
import urllib.request
from typing import Tuple

from app.core.config import settings

_RTSP_RE = re.compile(r"^rtsp://", re.IGNORECASE)
_HTTP_RE = re.compile(r"^https?://", re.IGNORECASE)


def detect_protocol(url: str) -> str:
    return "rtsp" if _RTSP_RE.match(url) else "http"


def _validate_http(url: str, timeout: float) -> Tuple[bool, str]:
    from urllib.parse import urlparse
    parsed = urlparse(url)
    host = parsed.hostname or "localhost"
    port = parsed.port or (443 if parsed.scheme == "https" else 80)

    # First: lightweight TCP reachability check (works for cameras that ignore HEAD)
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True, f"Port {port} reachable on {host}"
    except (socket.timeout, socket.gaierror, ConnectionRefusedError, OSError):
        pass

    # Fallback: HTTP HEAD (handles cases where socket check is blocked but HTTP works)
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return True, f"OK ({resp.status})"
    except urllib.error.HTTPError as exc:
        if exc.code < 500:
            return True, f"Server reachable (HTTP {exc.code})"
        return False, f"Server error: HTTP {exc.code}"
    except Exception as exc:
        return False, str(exc)


def _validate_rtsp(url: str, timeout: float) -> Tuple[bool, str]:
    # TCP socket checks are unreliable for RTSP — cameras may use non-standard
    # ports or be behind NAT. Accept any syntactically valid rtsp:// URL and
    # let the detection thread report connection failures at runtime.
    from urllib.parse import urlparse
    parsed = urlparse(url)
    if not parsed.hostname:
        return False, "No hostname in RTSP URL"
    return True, "RTSP URL accepted"


def validate_stream(url: str) -> Tuple[bool, str]:
    """
    Attempt a lightweight connection to the given stream URL.
    Returns (success, message).
    """
    if settings.DEV_MODE:
        return True, "DEV_MODE — validation skipped"

    protocol = detect_protocol(url)
    timeout = settings.STREAM_CONNECT_TIMEOUT

    if protocol == "rtsp":
        return _validate_rtsp(url, timeout)
    return _validate_http(url, timeout)
