"""Pure frame helpers: HD cap, AI-sized copy, JPEG encode, preview-width grouping, AI rate gate."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import cv2
import numpy as np

MIN_PREVIEW_WIDTH = 160


def cap_width(frame: np.ndarray, max_width: Optional[int]) -> np.ndarray:
    """Downscale (aspect preserved) only when wider than max_width; otherwise return the same array."""
    if not max_width:
        return frame
    h, w = frame.shape[:2]
    if w <= max_width:
        return frame
    scale = max_width / float(w)
    return cv2.resize(frame, (int(max_width), max(1, int(round(h * scale)))), interpolation=cv2.INTER_AREA)


def ai_copy(frame: np.ndarray, width: int = 640) -> np.ndarray:
    return cap_width(frame, width)


def encode_jpeg(frame: np.ndarray, quality: int) -> Optional[bytes]:
    ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, int(quality)])
    return buf.tobytes() if ok else None


def group_by_width(subs: Dict[Any, Optional[int]], max_width: int) -> Dict[int, List[Any]]:
    """Group preview subscribers by the width they asked for (None = full HD cap), so each
    distinct width is encoded once. Widths are clamped to [MIN_PREVIEW_WIDTH, max_width]."""
    groups: Dict[int, List[Any]] = {}
    for sub, width in subs.items():
        w = max_width if not width else max(MIN_PREVIEW_WIDTH, min(int(width), max_width))
        groups.setdefault(w, []).append(sub)
    return groups


def should_run_ai(now: float, last: float, max_fps: float) -> bool:
    if max_fps <= 0:
        return True
    return (now - last) >= (1.0 / max_fps) - 1e-6
