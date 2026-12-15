"""Per-camera rolling frame buffer for pre-accident clip generation."""
from __future__ import annotations

import struct
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

CLIP_DIR = Path(__file__).parents[3] / "clips"
BUFFER_JPEG_QUALITY = 85


# ── MP4 faststart (pure Python) ───────────────────────────────────────────────

def _patch_offsets(data: bytearray, base: int, end: int, delta: int) -> None:
    """Walk atoms in data[base:end] and add *delta* to every stco/co64 entry."""
    pos = base
    while pos + 8 <= end:
        size = struct.unpack(">I", data[pos : pos + 4])[0]
        name = data[pos + 4 : pos + 8]
        if size < 8 or pos + size > end:
            break
        if name == b"stco":
            count = struct.unpack(">I", data[pos + 12 : pos + 16])[0]
            for i in range(count):
                p = pos + 16 + i * 4
                old = struct.unpack(">I", data[p : p + 4])[0]
                data[p : p + 4] = struct.pack(">I", old + delta)
        elif name == b"co64":
            count = struct.unpack(">I", data[pos + 12 : pos + 16])[0]
            for i in range(count):
                p = pos + 16 + i * 8
                old = struct.unpack(">Q", data[p : p + 8])[0]
                data[p : p + 8] = struct.pack(">Q", old + delta)
        elif name in (b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts", b"udta"):
            _patch_offsets(data, pos + 8, pos + size, delta)
        pos += size


def _apply_faststart(path: Path) -> None:
    """Rewrite *path* so the moov atom precedes mdat (browser-compatible).

    OpenCV's mp4v writer places moov at the END of the file.  Browsers need
    moov BEFORE mdat to start playback without downloading the whole file.
    This pure-Python implementation relocates the atom and patches the chunk
    offset tables — no external tools required.
    """
    raw = bytearray(path.read_bytes())

    # Parse top-level atoms
    atoms: dict[bytes, tuple[int, int]] = {}
    pos = 0
    while pos + 8 <= len(raw):
        size = struct.unpack(">I", raw[pos : pos + 4])[0]
        name = raw[pos + 4 : pos + 8]
        if size == 0:
            size = len(raw) - pos
        if size < 8:
            break
        atoms[bytes(name)] = (pos, size)
        pos += size

    if b"moov" not in atoms or b"mdat" not in atoms:
        return  # unexpected structure — leave as-is

    moov_off, moov_size = atoms[b"moov"]
    mdat_off, mdat_size = atoms[b"mdat"]

    if moov_off < mdat_off:
        return  # already faststart

    ftyp_data = bytes(raw[atoms[b"ftyp"][0] : atoms[b"ftyp"][0] + atoms[b"ftyp"][1]]) if b"ftyp" in atoms else b""
    moov_data = bytearray(raw[moov_off : moov_off + moov_size])
    mdat_data = bytes(raw[mdat_off : mdat_off + mdat_size])

    # After reordering: ftyp + moov + mdat
    # mdat moves from mdat_off → len(ftyp_data) + moov_size
    new_mdat_off = len(ftyp_data) + moov_size
    delta = new_mdat_off - mdat_off
    _patch_offsets(moov_data, 0, len(moov_data), delta)

    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(ftyp_data + bytes(moov_data) + mdat_data)
    tmp.replace(path)


# ── Frame buffer ──────────────────────────────────────────────────────────────

class FrameBuffer:
    """Keeps the last N seconds of JPEG-compressed frames per camera in memory.

    Call feed() from the detection worker for every processed frame.
    Call save_clip() when an accident is detected to write an MP4.
    """

    def __init__(self, buffer_seconds: float = 40.0, fps: float = 10.0) -> None:
        self._buffer_seconds = buffer_seconds
        self._fps            = fps
        # camera_id → deque[(monotonic_time, frame)]
        self._buffers: dict[str, deque] = {}

    def feed(self, camera_id: str, frame: np.ndarray) -> None:
        ok, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, BUFFER_JPEG_QUALITY])
        if not ok:
            return
        now = time.monotonic()
        if camera_id not in self._buffers:
            self._buffers[camera_id] = deque()
        buf = self._buffers[camera_id]
        buf.append((now, jpeg.tobytes()))
        cutoff = now - self._buffer_seconds
        while buf and buf[0][0] < cutoff:
            buf.popleft()

    def save_clip(self, camera_id: str, pre_seconds: float = 5.0) -> str | None:
        """Write the last pre_seconds of frames as a faststart MP4.

        Returns the filename (relative to CLIP_DIR) or None on failure.
        """
        buf = self._buffers.get(camera_id)
        if not buf:
            return None

        now    = time.monotonic()
        cutoff = now - pre_seconds
        items  = [b for t, b in list(buf) if t >= cutoff]     # snapshot: the worker keeps appending
        frames = [cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR) for b in items]
        frames = [f for f in frames if f is not None]
        if not frames:
            return None

        try:
            CLIP_DIR.mkdir(parents=True, exist_ok=True)
            dt       = datetime.now(timezone.utc).strftime("%Y-%m-%d_%H%M%S")
            filename = f"video_clip_{dt}.mp4"
            path     = CLIP_DIR / filename
            h, w   = frames[0].shape[:2]
            writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"avc1"), self._fps, (w, h))
            if not writer.isOpened():
                # avc1 (H.264) is what browsers can actually play; mp4v (MPEG-4 Part 2)
                # almost never does, so it's only a last resort when avc1 won't open.
                writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), self._fps, (w, h))
                if not writer.isOpened():
                    print(f"[frame_buffer] VideoWriter failed to open for {filename}")
                    return None
            for frame in frames:
                writer.write(frame)
            writer.release()

            # Relocate moov atom to before mdat so browsers can play without
            # downloading the entire file first.
            try:
                _apply_faststart(path)
            except Exception as exc:  # noqa: BLE001
                print(f"[frame_buffer] faststart failed (clip still usable): {exc}")

            print(f"[frame_buffer] saved {len(frames)} frames -> {filename}")
            return filename
        except Exception as exc:  # noqa: BLE001
            print(f"[frame_buffer] clip write failed: {exc}")
            return None


frame_buffer = FrameBuffer()
