"""Centroid-based vehicle tracker for collision detection."""
from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass, field
from typing import Deque


@dataclass
class Track:
    track_id:             int
    class_name:           str
    bbox:                 tuple[int, int, int, int]
    centroid:             tuple[float, float]
    history:              Deque[tuple[float, float]] = field(
                              default_factory=lambda: deque(maxlen=8))
    frames_without_match: int = 0

    def total_displacement(self) -> float:
        """Straight-line distance from oldest history point to current centroid.

        Requires only 1 history entry (vehicle seen in at least 2 frames).
        """
        if not self.history:
            return 0.0
        oldest = self.history[0]
        dx = self.centroid[0] - oldest[0]
        dy = self.centroid[1] - oldest[1]
        return math.sqrt(dx * dx + dy * dy)

    def last_frame_speed(self) -> float:
        """Displacement between the two most recent positions (px/frame)."""
        if not self.history:
            return 0.0
        prev = self.history[-1]
        dx = self.centroid[0] - prev[0]
        dy = self.centroid[1] - prev[1]
        return math.sqrt(dx * dx + dy * dy)

    def approach_speed_to(self, other: "Track") -> float:
        """Pixels/frame the pair is converging this frame (positive = closing in).

        Uses the delta between previous-frame separation and current separation.
        """
        if not self.history or not other.history:
            return 0.0
        dx_now = self.centroid[0] - other.centroid[0]
        dy_now = self.centroid[1] - other.centroid[1]
        dist_now = math.sqrt(dx_now * dx_now + dy_now * dy_now)

        dx_prev = self.history[-1][0] - other.history[-1][0]
        dy_prev = self.history[-1][1] - other.history[-1][1]
        dist_prev = math.sqrt(dx_prev * dx_prev + dy_prev * dy_prev)

        return dist_prev - dist_now   # positive → getting closer


def _centroid(bbox: tuple[int, int, int, int]) -> tuple[float, float]:
    x1, y1, x2, y2 = bbox
    return ((x1 + x2) / 2.0, (y1 + y2) / 2.0)


class VehicleTracker:
    """Nearest-neighbour centroid tracker.  One instance per camera."""

    def __init__(
        self,
        max_distance:    float = 200.0,
        max_lost_frames: int   = 5,
        history_len:     int   = 8,
    ) -> None:
        self._max_dist    = max_distance
        self._max_lost    = max_lost_frames
        self._history_len = history_len
        self._next_id     = 0
        self._tracks: dict[int, Track] = {}

    def update(self, detections: list[dict]) -> list[Track]:
        """Match detections to existing tracks; create/expire as needed.

        Returns only tracks that matched a detection this frame.
        """
        new_items = [
            (_centroid(tuple(d["bbox"])), d)  # type: ignore[arg-type]
            for d in detections
        ]
        matched_det: set[int] = set()

        for track in self._tracks.values():
            best_idx, best_dist = -1, self._max_dist
            for i, (cent, _) in enumerate(new_items):
                if i in matched_det:
                    continue
                dx = cent[0] - track.centroid[0]
                dy = cent[1] - track.centroid[1]
                dist = math.sqrt(dx * dx + dy * dy)
                if dist < best_dist:
                    best_dist, best_idx = dist, i

            if best_idx >= 0:
                cent, det = new_items[best_idx]
                matched_det.add(best_idx)
                track.history.append(track.centroid)   # save current before overwriting
                track.centroid   = cent
                track.bbox       = tuple(det["bbox"])  # type: ignore[assignment]
                track.class_name = det["class"]
                track.frames_without_match = 0
            else:
                track.frames_without_match += 1

        for i, (cent, det) in enumerate(new_items):
            if i not in matched_det:
                hist: Deque[tuple[float, float]] = deque(maxlen=self._history_len)
                self._tracks[self._next_id] = Track(
                    track_id=self._next_id,
                    class_name=det["class"],
                    bbox=tuple(det["bbox"]),  # type: ignore[arg-type]
                    centroid=cent,
                    history=hist,
                )
                self._next_id += 1

        for tid in [tid for tid, t in self._tracks.items()
                    if t.frames_without_match > self._max_lost]:
            del self._tracks[tid]

        return [t for t in self._tracks.values() if t.frames_without_match == 0]
