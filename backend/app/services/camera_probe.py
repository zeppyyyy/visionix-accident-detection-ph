"""Staged camera probe: input → dns → tcp → rtsp(auth/path) → decode → ok. Never returns a password."""
from __future__ import annotations

import ipaddress
import socket
import threading
import time
from dataclasses import asdict, dataclass, field
from typing import Callable, List, Optional, Tuple

from app.core.config import settings
from .rtsp_client import RtspError, describe
from .rtsp_paths import brand_from_server_header, candidate_paths
from .rtsp_url import build_stream_url, normalize_path, redact_url

STAGE_INPUT, STAGE_DNS, STAGE_TCP = "input", "dns", "tcp"
STAGE_AUTH, STAGE_PATH, STAGE_RTSP = "auth", "path", "rtsp"
STAGE_DECODE, STAGE_OK, STAGE_BUSY = "decode", "ok", "busy"

TCP_TIMEOUT = 3.0
DESCRIBE_TIMEOUT = 4.0
FRAME_TIMEOUT = 8.0
MAX_DECODE_CANDIDATES = 4
SLOT_WAIT_SECONDS = 2.0
_probe_slots = threading.BoundedSemaphore(max(1, settings.PROBE_MAX_CONCURRENT))

FrameReader = Callable[[str, float], Optional[Tuple[int, int]]]


@dataclass
class ProbeRequest:
    protocol: str = "rtsp"
    host: str = ""
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    brand: str = "auto"
    path: Optional[str] = None
    channel: int = 1


@dataclass
class ProbeResult:
    ok: bool
    stage: str
    message: str
    hint: str = ""
    url_clean: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    upgraded_from_sub: bool = False
    brand_guess: Optional[str] = None
    tried: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


def is_blocked_host(host: str, infos=None) -> Optional[str]:
    """Reject link-local / cloud-metadata / multicast / unspecified targets (SSRF guard)."""
    addrs = []
    try:
        addrs.append(ipaddress.ip_address(host.strip("[]")))
    except ValueError:
        for info in infos or []:
            try:
                addrs.append(ipaddress.ip_address(info[4][0].split("%")[0]))
            except ValueError:
                pass
    for ip in addrs:
        if ip.is_link_local or ip.is_multicast or ip.is_unspecified:
            return "This address ({}) is not allowed as a camera target.".format(ip)
    return None


def default_frame_reader(url: str, timeout: float) -> Optional[Tuple[int, int]]:
    """Open the stream with OpenCV/FFmpeg and return (width, height) of one decoded frame."""
    try:
        import cv2  # noqa: PLC0415
        cap = cv2.VideoCapture()
        cap.set(cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, int(timeout * 1000))
        cap.set(cv2.CAP_PROP_READ_TIMEOUT_MSEC, int(timeout * 1000))
        cap.open(url, cv2.CAP_FFMPEG)
        try:
            if not cap.isOpened():
                return None
            ok, frame = cap.read()
            if not ok or frame is None:
                return None
            h, w = frame.shape[:2]
            return int(w), int(h)
        finally:
            cap.release()
    except Exception:  # noqa: BLE001
        return None


def _fail(stage, message, hint="", tried=None) -> ProbeResult:
    return ProbeResult(False, stage, message, hint, tried=list(tried or []))


def probe_camera(
    req: ProbeRequest,
    *,
    describe_fn=describe,
    frame_reader: FrameReader = default_frame_reader,
) -> ProbeResult:
    if not _probe_slots.acquire(timeout=SLOT_WAIT_SECONDS):
        return _fail(STAGE_BUSY, "Too many connection tests are running.", "Wait a few seconds and try again.")
    try:
        return _probe(req, describe_fn, frame_reader)
    finally:
        _probe_slots.release()


def _probe(req: ProbeRequest, describe_fn, frame_reader: FrameReader) -> ProbeResult:
    started = time.monotonic()
    protocol = (req.protocol or "rtsp").lower()
    host = (req.host or "").strip()
    if not host:
        return _fail(STAGE_INPUT, "Enter the camera's IP address or host name.")
    port = req.port or (554 if protocol == "rtsp" else 80)
    if not (1 <= int(port) <= 65535):
        return _fail(STAGE_INPUT, "Port must be between 1 and 65535.")

    # dns
    try:
        infos = socket.getaddrinfo(host.strip("[]"), port, type=socket.SOCK_STREAM)
    except socket.gaierror:
        return _fail(STAGE_DNS, "Cannot resolve the host name '{}'.".format(host),
                     "Check the spelling, or use the camera's IP address.")
    blocked = is_blocked_host(host, infos)
    if blocked:
        return _fail(STAGE_INPUT, blocked)

    # tcp
    try:
        socket.create_connection((host.strip("[]"), int(port)), timeout=TCP_TIMEOUT).close()
    except ConnectionRefusedError:
        return _fail(STAGE_TCP, "Port {} is closed on {}.".format(port, host),
                     "RTSP may be disabled on the camera, or it uses a different port.")
    except (socket.timeout, OSError):
        return _fail(STAGE_TCP, "{} is not reachable from this PC.".format(host),
                     "It may be powered off, have a different IP, or be on a different/isolated network "
                     "(for example behind a Wi-Fi repeater with client isolation).")

    if protocol != "rtsp":
        url_clean = build_stream_url(protocol, host, int(port), None, None, req.path or "/")
        size = frame_reader(url_clean, FRAME_TIMEOUT) if (req.username is None) else None
        return ProbeResult(True, STAGE_OK, "Camera is reachable.",
                           url_clean=url_clean, width=size[0] if size else None, height=size[1] if size else None)

    # rtsp: walk candidate paths (sequential; stop on rejected credentials)
    paths = candidate_paths(req.brand or "auto", req.channel or 1, None, req.path)
    tried: List[str] = []
    live: List[str] = []
    brand_guess: Optional[str] = None
    user_path_mode = bool(req.path and req.path.strip())
    for path in paths:
        if time.monotonic() - started > settings.PROBE_TIMEOUT:
            break
        tried.append(path)
        try:
            out = describe_fn(host.strip("[]"), int(port), path, req.username, req.password, DESCRIBE_TIMEOUT)
        except (RtspError, OSError) as exc:
            return _fail(STAGE_RTSP, "The port answers but does not behave like an RTSP camera ({}).".format(
                redact_url(str(exc))), "Check the port number.", tried)
        brand_guess = brand_guess or brand_from_server_header(out.server)
        if out.needs_auth:
            return _fail(STAGE_AUTH, "This camera requires a username and password.",
                         "Enter the camera's login (the one you set in its app or web page).", tried)
        if out.credentials_rejected:
            return _fail(STAGE_AUTH, "The camera rejected the username or password.",
                         "Check them in the camera's own app. Repeated failures can lock the account for a while.",
                         tried)
        if out.status == 200:
            live.append(path)
            if not user_path_mode:
                break   # first live main path is enough; do not open more sessions than needed

    if not live:
        return _fail(STAGE_PATH, "The camera answered and the login worked, but no known stream path opened.",
                     "Open the Advanced option and enter the stream path from the camera's manual or app.", tried)

    # decode: one candidate at a time; largest picture wins
    best: Optional[Tuple[str, int, int]] = None
    for path in live[:MAX_DECODE_CANDIDATES]:
        url_full = build_stream_url("rtsp", host, int(port), req.username, req.password, path)
        size = frame_reader(url_full, FRAME_TIMEOUT)
        if size and (best is None or size[0] * size[1] > best[1] * best[2]):
            best = (path, size[0], size[1])
    if best is None:
        return _fail(STAGE_DECODE, "The stream opens but no video arrives.",
                     "The camera may use a codec this PC cannot decode, or the connection is too slow.", tried)

    chosen, width, height = best
    original = normalize_path(req.path) if user_path_mode else None
    upgraded = bool(original and chosen != original)
    hint = ""
    if user_path_mode and original and chosen == original and len(live) == 1 and len(paths) > 1:
        hint = "This looks like a low-resolution stream and no higher-resolution one was found."
    return ProbeResult(True, STAGE_OK, "Connected: {}x{} stream.".format(width, height), hint,
                       build_stream_url("rtsp", host, int(port), None, None, chosen),
                       width, height, upgraded, brand_guess, tried)
