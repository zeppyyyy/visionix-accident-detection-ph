"""Dominant colour detection from a vehicle crop using HSV histograms.

Key improvements over the naive mean-based approach
────────────────────────────────────────────────────
• Center-crop (middle 70 % × 65 %) is used instead of the full bounding box
  so that road asphalt, sky, and sidewalk pixels do not bleed into the result.
• Achromatic classification (white / silver / black) is decided by PIXEL COUNT
  rather than channel mean — more robust to mixed backgrounds.
• Chromatic hue is found with a SATURATION-WEIGHTED histogram so that faint
  haze pixels do not out-vote the vivid body-panel colour.
• Shadow pixels (V < 35) are excluded entirely from voting.
"""
from __future__ import annotations

import cv2
import numpy as np

# (label, hue_lo, hue_hi) — OpenCV hue range 0–180
_HUE_RANGES: list[tuple[str, int, int]] = [
    ("red",    0,   10),
    ("orange", 10,  22),
    ("yellow", 22,  38),
    ("green",  38,  85),
    ("blue",   85, 130),
    ("purple", 130, 145),
    ("pink",   145, 165),
    ("red",    165, 180),   # red wraps the hue wheel
]

# Minimum saturation to consider a pixel "chromatic".
_SAT_THRESH = 55

# Minimum value (brightness) to include a pixel at all (skip dark shadows).
_VAL_MIN = 35

# If this fraction of bright pixels is chromatic, the colour is declared non-neutral.
_CHROMA_RATIO_THRESH = 0.18


def _center_crop(img: np.ndarray, cx: float = 0.70, cy: float = 0.65) -> np.ndarray:
    """Return the inner cx × cy rectangle to reduce background contamination."""
    h, w = img.shape[:2]
    if h < 4 or w < 4:
        return img
    x0 = int(w * (1 - cx) / 2)
    y0 = int(h * (1 - cy) / 2)
    x1 = w - x0
    y1 = h - y0
    cropped = img[y0:y1, x0:x1]
    return cropped if cropped.size > 0 else img


def _classify_hsv(hsv: np.ndarray) -> str:
    h = hsv[:, :, 0].flatten().astype(np.int32)
    s = hsv[:, :, 1].flatten().astype(np.int32)
    v = hsv[:, :, 2].flatten().astype(np.int32)

    # ── Step 1: exclude very dark shadow pixels ──────────────────────────────
    bright = v > _VAL_MIN
    n_bright = int(bright.sum())
    if n_bright < 10:
        return "unknown"

    # ── Step 2: decide achromatic vs chromatic via pixel vote ────────────────
    chromatic = bright & (s > _SAT_THRESH)
    chroma_ratio = chromatic.sum() / n_bright

    if chroma_ratio < _CHROMA_RATIO_THRESH:
        # Achromatic: classify by median value of bright pixels
        bright_v = v[bright]
        med_v = float(np.median(bright_v))
        med_s = float(np.median(s[bright]))

        if med_s < 25 and med_v > 185:
            return "white"
        if med_v < 110:
            return "black"
        return "silver"

    # ── Step 3: chromatic hue via saturation-weighted histogram ─────────────
    h_c = h[chromatic]
    s_c = s[chromatic].astype(np.float32)

    best_label, best_score = "unknown", 0.0
    for label, lo, hi in _HUE_RANGES:
        mask = (h_c >= lo) & (h_c < hi)
        score = float(s_c[mask].sum())   # weight by saturation → vivid pixels win
        if score > best_score:
            best_score, best_label = score, label

    return best_label


class ColorDetector:
    """Stateless dominant-colour classifier.  Thread-safe."""

    def detect(self, crop: np.ndarray) -> str:
        try:
            if crop.size == 0 or crop.ndim < 3:
                return "unknown"
            center = _center_crop(crop)
            if center.size == 0:
                center = crop
            hsv = cv2.cvtColor(center, cv2.COLOR_BGR2HSV)
            return _classify_hsv(hsv)
        except Exception:  # noqa: BLE001
            return "unknown"
