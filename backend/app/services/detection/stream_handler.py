"""Thread-based stream reader — HD frames, MJPEG first, /capture snapshot fallback."""
from __future__ import annotations

import threading
import time
import urllib.request
from typing import Callable, Optional
from urllib.parse import urlparse, quote

import cv2
import numpy as np

from app.core.config import settings

from .frame_utils import cap_width


def _sanitize_rtsp_url(url: str) -> str:
    """Percent-encode special chars (e.g. '@') in the password portion of an RTSP URL.

    An unencoded '@' in the password makes URL parsers treat the wrong token
    as the host. FFmpeg/libav also mis-parses such URLs, causing VideoCapture
    to silently fail.  We encode only the password, leaving the rest intact.
    """
    try:
        p = urlparse(url)
        if p.scheme.lower() != "rtsp" or not p.password:
            return url
        safe_password = quote(p.password, safe="")
        netloc = f"{p.username}:{safe_password}@{p.hostname}"
        if p.port:
            netloc += f":{p.port}"
        return p._replace(netloc=netloc).geturl()
    except Exception:  # noqa: BLE001
        return url


def _derive_capture_url(stream_url: str) -> str | None:
    """Return http://<host>:<port>/capture from any HTTP stream URL, or None."""
    try:
        p = urlparse(stream_url)
        if p.scheme not in ("http", "https"):
            return None
        host = p.hostname or "localhost"
        port = p.port
        base = f"{p.scheme}://{host}" + (f":{port}" if port else "")
        return f"{base}/capture"
    except Exception:  # noqa: BLE001
        return None


class StreamHandler:
    """Reads frames from an RTSP or HTTP stream in a background daemon thread.

    Strategy:
    1. Try cv2.VideoCapture (works for RTSP and well-behaved MJPEG servers).
    2. If that fails, derive http://<host>/capture and poll it at *fps_limit* Hz.
    3. Reconnects automatically when either source drops.
    """

    def __init__(
        self,
        camera_id: str,
        stream_url: str,
        on_frame: Callable[[np.ndarray], None],
        fps_limit: float = 3.0,
        reconnect_delay: float = 3.0,
        on_status: Optional[Callable[[bool], None]] = None,
    ) -> None:
        self.camera_id       = camera_id
        self.stream_url      = stream_url
        self.on_frame        = on_frame
        self.fps_limit       = fps_limit
        self.reconnect_delay = reconnect_delay
        self.on_status       = on_status
        self._running        = False
        self._thread: threading.Thread | None = None
        self._last_online: Optional[bool] = None

    def start(self) -> None:
        if self._running:
            return
        self._running = True
        self._thread = threading.Thread(
            target=self._loop,
            daemon=True,
            name=f"stream-{self.camera_id}",
        )
        self._thread.start()

    def stop(self) -> None:
        self._running = False

    def is_running(self) -> bool:
        return self._running

    def _report(self, online: bool) -> None:
        if self.on_status is None or self._last_online is online:
            return
        self._last_online = online
        try:
            self.on_status(online)
        except Exception:  # noqa: BLE001
            pass

    # ── internal ──────────────────────────────────────────────────────────────

    def _loop(self) -> None:
        interval = 1.0 / max(self.fps_limit, 0.1)
        is_rtsp   = self.stream_url.lower().startswith("rtsp")
        stream_url = _sanitize_rtsp_url(self.stream_url) if is_rtsp else self.stream_url
        rtsp_retry_delay = 20.0  # longer back-off for RTSP to avoid flooding the camera
        while self._running:
            # --- attempt 1: OpenCV VideoCapture (RTSP / proper MJPEG) ---
            # Set timeout properties BEFORE open() so they take effect.
            cap = cv2.VideoCapture()
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)  # minimise internal decoder buffer
            if is_rtsp:
                cap.set(cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 15_000)
                cap.set(cv2.CAP_PROP_READ_TIMEOUT_MSEC, 10_000)
            cap.open(stream_url, cv2.CAP_FFMPEG)
            if cap.isOpened():
                rtsp_retry_delay = 20.0  # reset on success
                self._report(True)
                self._drain_cap(cap, interval)
                cap.release()
                if self._running:
                    time.sleep(self.reconnect_delay)
                continue
            cap.release()

            if is_rtsp:
                # RTSP failed — wait long enough for the camera to release its session slot
                self._report(False)
                print(f"[stream/{self.camera_id}] RTSP open failed, retrying in {rtsp_retry_delay:.0f}s")
                time.sleep(rtsp_retry_delay)
                rtsp_retry_delay = min(rtsp_retry_delay * 1.5, 120.0)  # cap at 2 min
                continue

            # --- attempt 2: HTTP snapshot polling (/capture) ---
            capture_url = _derive_capture_url(self.stream_url)
            print(f"[stream/{self.camera_id}] MJPEG failed, falling back to {capture_url}")
            if capture_url:
                self._drain_snapshot(capture_url, interval)
                if self._running:
                    time.sleep(self.reconnect_delay)
                continue

            # Both failed (e.g. unknown protocol)
            time.sleep(self.reconnect_delay)

    def _drain_cap(self, cap: cv2.VideoCapture, interval: float) -> None:
        """Forward frames from an already-open VideoCapture.

        grab() fetches the next compressed packet without decoding — we call it
        in a tight loop to drain any frames that arrived between processing ticks.
        retrieve() only decodes when the fps-limit interval has elapsed, so the
        detection worker always sees the *latest* frame rather than one that has
        been sitting in the RTSP buffer for several seconds.
        """
        last_sent = 0.0
        while self._running:
            if not cap.grab():
                break
            now = time.monotonic()
            if now - last_sent < interval:
                continue  # keep draining without decoding
            ret, frame = cap.retrieve()
            if not ret:
                break
            last_sent = now
            self._emit(cap_width(frame, settings.STREAM_MAX_WIDTH))   # HD frame; the AI copy is made downstream

    def _drain_snapshot(self, capture_url: str, interval: float) -> None:
        """Poll /capture JPEG endpoint until failures or stopped."""
        consecutive_failures = 0
        while self._running and consecutive_failures < 5:
            t0 = time.monotonic()
            try:
                req = urllib.request.Request(
                    capture_url,
                    headers={"Connection": "close"},
                )
                with urllib.request.urlopen(req, timeout=5) as resp:
                    data = resp.read()
                buf   = np.frombuffer(data, np.uint8)
                frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
                if frame is not None:
                    consecutive_failures = 0
                    self._emit(cap_width(frame, settings.STREAM_MAX_WIDTH))
                else:
                    consecutive_failures += 1
            except Exception:  # noqa: BLE001
                consecutive_failures += 1

            elapsed = time.monotonic() - t0
            remaining = interval - elapsed
            if remaining > 0:
                time.sleep(remaining)

    def _emit(self, frame: np.ndarray) -> None:
        try:
            self.on_frame(frame)
        except Exception:  # noqa: BLE001
            pass
