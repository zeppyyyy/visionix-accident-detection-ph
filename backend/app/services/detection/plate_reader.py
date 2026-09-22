"""Automatic License Plate Recognition (ALPR) via EasyOCR.

Pipeline
────────
1. Locate plate candidate regions inside the vehicle crop using a white-region
   filter (Philippine plates are white/yellow with high contrast text).
2. Also try the bottom-third of the crop (plates sit at bumper level).
3. Preprocess each candidate: CLAHE contrast enhancement → upscale → grayscale.
4. Run EasyOCR with a character allowlist (A-Z, 0-9, space) to cut noise.
5. Validate against Philippine plate regex; return the best match.

Supported Philippine plate formats
────────────────────────────────────
  Modern  (post-2013) : ABC 1234  — 3 letters + space + 4 digits
  Classic (pre-2013)  : AB 1234   — 2 letters + space + 4 digits
  Some government / special plates follow slightly different patterns but
  the regex is intentionally broad enough to catch them.
"""
from __future__ import annotations

import re

import cv2
import numpy as np

_PH_PLATE = re.compile(r"\b[A-Z]{2,3}[ -]?\d{3,4}\b")
_ALLOWLIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 "

# Minimum OCR confidence to accept a plate reading.
_MIN_CONF = 0.40


# ── image helpers ─────────────────────────────────────────────────────────────

def _preprocess(img: np.ndarray) -> np.ndarray:
    """CLAHE + upscale + grayscale → BGR for EasyOCR input."""
    h, w = img.shape[:2]
    if h == 0 or w == 0:
        return img
    # Upscale so the tallest side is at least 80 px (OCR needs readable pixels).
    scale = max(80 / h, 1.0)
    if scale > 1.0:
        img = cv2.resize(img, (int(w * scale), int(h * scale)),
                         interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img.copy()
    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(4, 4))
    gray = clahe.apply(gray)
    return cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)


def _plate_candidates(crop: np.ndarray) -> list[np.ndarray]:
    """Return sub-images that are likely to contain a license plate."""
    h, w = crop.shape[:2]
    candidates: list[np.ndarray] = []

    # ── Strategy A: white/yellow rectangular regions ─────────────────────────
    # Philippine plates are white or yellow with a distinctive aspect ratio.
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)

    # White mask: low saturation, high value
    white_mask = cv2.inRange(hsv, (0, 0, 160), (180, 60, 255))
    # Yellow mask (some government / motorcycle plates)
    yellow_mask = cv2.inRange(hsv, (18, 80, 130), (35, 255, 255))
    plate_mask = cv2.bitwise_or(white_mask, yellow_mask)

    # Close small gaps so the plate reads as one blob
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (15, 5))
    plate_mask = cv2.morphologyEx(plate_mask, cv2.MORPH_CLOSE, kernel)

    contours, _ = cv2.findContours(plate_mask, cv2.RETR_EXTERNAL,
                                   cv2.CHAIN_APPROX_SIMPLE)
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:6]:
        x, y, cw, ch = cv2.boundingRect(cnt)
        if ch < 6 or cw < 20:
            continue
        aspect = cw / ch
        if not (2.0 <= aspect <= 8.0):
            continue
        area_ratio = (cw * ch) / max(w * h, 1)
        if area_ratio < 0.003:
            continue
        # Add padding around the detected rectangle
        pad_x = max(3, cw // 8)
        pad_y = max(3, ch // 2)
        x0 = max(0, x - pad_x)
        y0 = max(0, y - pad_y)
        x1 = min(w, x + cw + pad_x)
        y1 = min(h, y + ch + pad_y)
        region = crop[y0:y1, x0:x1]
        if region.size > 0:
            candidates.append(region)

    # ── Strategy B: bottom-third of the vehicle crop ─────────────────────────
    # Plates are mounted at bumper / grille level, roughly in the lower portion.
    y_start = int(h * 0.55)
    bottom = crop[y_start:, :]
    if bottom.size > 0:
        candidates.append(bottom)

    # ── Strategy C: full crop as final fallback ───────────────────────────────
    candidates.append(crop)

    return candidates


def _clean(text: str) -> str:
    text = text.strip().upper()
    text = re.sub(r"[-._]", " ", text)      # normalise delimiters
    text = re.sub(r"[^A-Z0-9 ]", "", text)  # strip non-plate characters
    text = re.sub(r" {2,}", " ", text)       # collapse multiple spaces
    return text.strip()


# ── main class ────────────────────────────────────────────────────────────────

class PlateReader:
    """Runs EasyOCR on vehicle crop candidates and extracts a Philippine plate."""

    def __init__(self) -> None:
        self._reader = None
        self._tried  = False

    def _load(self) -> None:
        if self._tried:
            return
        self._tried = True
        try:
            import easyocr  # type: ignore[import]
            self._reader = easyocr.Reader(
                ["en"],
                gpu=False,
                verbose=False,
            )
            print("[PlateReader] EasyOCR loaded")
        except Exception as exc:  # noqa: BLE001
            print(f"[PlateReader] EasyOCR unavailable: {exc}")
            self._reader = None

    def available(self) -> bool:
        self._load()
        return self._reader is not None

    def extract(self, crop: np.ndarray) -> str:
        """Return a Philippine plate string from a vehicle bounding-box crop, or ''."""
        self._load()
        if self._reader is None or crop.size == 0:
            return ""

        for region in _plate_candidates(crop):
            preprocessed = _preprocess(region)
            try:
                ocr_results = self._reader.readtext(
                    preprocessed,
                    detail=1,
                    allowlist=_ALLOWLIST,
                    paragraph=False,
                    width_ths=0.7,
                    height_ths=0.7,
                )
                for (_, text, conf) in ocr_results:
                    if conf < _MIN_CONF:
                        continue
                    cleaned = _clean(text)
                    match = _PH_PLATE.search(cleaned)
                    if match:
                        return match.group()
            except Exception:  # noqa: BLE001
                continue

        return ""
