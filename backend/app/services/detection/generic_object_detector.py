"""Class-agnostic object detector via background subtraction.

Separate from VehicleDetector on purpose: that one recognizes real-world
road vehicle classes (bus/car/jeep/motor/tricycle/van/truck) and is what the
production camera pipeline uses. This one detects "something is here that
wasn't a moment ago" with zero semantic understanding and zero training
data needed -- it works the same for a toy car, a real car, or a dropped
box, which is exactly the point: the collision/rollover/box-merge checks in
collision_analyzer.py only need bounding boxes and a class_name string, not
real vehicle-class accuracy.

Trade-off, stated plainly: background subtraction is noisy outdoors
(shadows, lighting shifts, swaying trees/plants), so this is NOT wired into
the production VehicleDetector path -- only use it where that noise is
acceptable (a controlled demo scene, not a live road camera).
"""
from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np


@dataclass
class GenericDetection:
    class_name: str   # always "object" -- no semantic class, by design
    confidence: float
    bbox: tuple[int, int, int, int]
    track_id: None = None   # caller's tracker assigns identity via IoU/centroid matching


class GenericObjectDetector:
    """One instance per camera -- the background model is scene-specific."""

    def __init__(
        self,
        min_area_px: int = 2200,
        history: int = 300,
        var_threshold: float = 32.0,
        # Slower learning rate than MOG2's default so a vehicle that stops
        # (e.g. right after a collision) doesn't get absorbed into the
        # background and disappear in just a few frames -- we specifically
        # need it to STILL be "foreground" right when it stops.
        learning_rate: float = 0.002,
        # Process at half resolution: ~4x less per-pixel work for MOG2 +
        # morphology (the actual CPU cost), which is what pushed the backend
        # to ~387% CPU in the first live test. min_area_px stays in FULL-res
        # units (callers reason in the original frame's scale); it's
        # converted internally. This also makes small-blob noise (e.g. a
        # flickering on-screen clock digit) relatively easier to filter out,
        # since min_area no longer scaled down with it.
        downscale: int = 2,
    ) -> None:
        self._min_area = min_area_px / (downscale * downscale)
        self._learning_rate = learning_rate
        self._downscale = downscale
        self._bg = cv2.createBackgroundSubtractorMOG2(
            history=history, varThreshold=var_threshold, detectShadows=True,
        )
        self._warm_frames = 0
        self._warmup_needed = min(30, history // 10)

    def detect(self, frame: np.ndarray) -> list[GenericDetection]:
        d = self._downscale
        small = cv2.resize(frame, (frame.shape[1] // d, frame.shape[0] // d),
                            interpolation=cv2.INTER_AREA) if d > 1 else frame

        mask = self._bg.apply(small, learningRate=self._learning_rate)
        self._warm_frames += 1
        if self._warm_frames < self._warmup_needed:
            return []   # background model hasn't stabilised yet -- everything would look like foreground

        # Shadows are marked 127 by MOG2 (detectShadows=True); keep only
        # confident foreground (255), drop shadow pixels (127) and background (0).
        _, solid = cv2.threshold(mask, 200, 255, cv2.THRESH_BINARY)
        solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))

        contours, _ = cv2.findContours(solid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        out: list[GenericDetection] = []
        for c in contours:
            area = cv2.contourArea(c)
            if area < self._min_area:
                continue
            x, y, w, h = cv2.boundingRect(c)
            # Confidence here isn't a learned probability -- it's a simple
            # proxy (how solidly the contour fills its own bounding box) so
            # downstream per-class confidence thresholds still have something
            # meaningful to gate on.
            fill_ratio = area / max(w * h, 1)
            conf = round(min(0.4 + fill_ratio * 0.5, 0.95), 3)
            out.append(GenericDetection(
                class_name="object", confidence=conf,
                bbox=(x * d, y * d, (x + w) * d, (y + h) * d),
            ))
        return out
