"""Centroid-based vehicle tracker for collision detection."""
from __future__ import annotations

import math
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Deque, Optional

# How many early sightings establish a vehicle's "normal" shape before
# rollover detection starts comparing against it.
_ASPECT_BASELINE_SAMPLES = 5

# Short rolling window (frames) for box-area growth-rate checks. Unlike the
# aspect-ratio baseline above (locked once, for a vehicle's whole lifetime),
# this is a sliding window -- box area is EXPECTED to change gradually as a
# vehicle drives toward/away from the camera, so only a sudden jump within
# this short window (not a locked baseline) is anomalous.
_AREA_HISTORY_LEN = 3   # shorter window = faster to react to a quick merge, at AI_MAX_FPS=2 that's 1.5s not 2.5s


@dataclass
class Track:
    track_id:             int
    class_name:           str
    bbox:                 tuple[int, int, int, int]
    centroid:             tuple[float, float]
    centroid_t:           float = 0.0   # time.monotonic() when `centroid` was set
    # (x, y, t) of earlier positions — t enables real px/sec speed, not just px/frame.
    history:              Deque[tuple[float, float, float]] = field(
                              default_factory=lambda: deque(maxlen=8))
    frames_without_match: int = 0

    # Rollover detection: a vehicle's own early sightings establish what it
    # normally looks like (width/height ratio); a later sighting that's
    # drastically different in shape -- not just viewing-angle drift -- is a
    # real, checkable visual signal (confirmed against a real flipped-truck
    # photo: its box reads far taller/narrower than an upright truck's would).
    _aspect_samples:      Deque[float] = field(default_factory=lambda: deque(maxlen=_ASPECT_BASELINE_SAMPLES))
    baseline_aspect_ratio: Optional[float] = None

    # Box-merge detection: when two vehicles actually collide, YOLO's NMS
    # sometimes suppresses one of the two overlapping boxes entirely, leaving
    # a single surviving track whose box abruptly covers both vehicles. A
    # sliding window (not a locked baseline -- area legitimately grows as a
    # vehicle approaches the camera) catches the sudden jump that gradual
    # approach wouldn't produce.
    _area_history:         Deque[float] = field(default_factory=lambda: deque(maxlen=_AREA_HISTORY_LEN))

    def aspect_ratio(self) -> float:
        """Current width/height of the bbox. >1 = wider than tall."""
        x1, y1, x2, y2 = self.bbox
        h = max(y2 - y1, 1)
        return (x2 - x1) / h

    def record_aspect_sample(self) -> None:
        """Call once per update while the baseline isn't locked in yet."""
        if self.baseline_aspect_ratio is not None:
            return
        self._aspect_samples.append(self.aspect_ratio())
        if len(self._aspect_samples) >= _ASPECT_BASELINE_SAMPLES:
            self.baseline_aspect_ratio = sum(self._aspect_samples) / len(self._aspect_samples)

    def area(self) -> float:
        x1, y1, x2, y2 = self.bbox
        return max(x2 - x1, 0) * max(y2 - y1, 0)

    def record_area_sample(self) -> None:
        """Call every update (not just until a baseline locks -- this is a
        sliding window, re-evaluated continuously)."""
        self._area_history.append(self.area())

    def area_growth_ratio(self) -> float:
        """Current area vs the oldest area in the short rolling window.
        Returns 1.0 (no anomaly) until the window has filled."""
        if len(self._area_history) < _AREA_HISTORY_LEN:
            return 1.0
        oldest = self._area_history[0]
        if oldest <= 0:
            return 1.0
        return self.area() / oldest

    def aspect_ratio_deviation(self) -> float:
        """How many times different the current shape is from this vehicle's
        own established baseline (>=1.0; 1.0 = unchanged). Returns 1.0 (no
        anomaly) if a baseline hasn't been established yet."""
        if self.baseline_aspect_ratio is None or self.baseline_aspect_ratio <= 0:
            return 1.0
        current = self.aspect_ratio()
        if current <= 0:
            return 1.0
        return max(current / self.baseline_aspect_ratio, self.baseline_aspect_ratio / current)

    def speed_px_s(self) -> float:
        """Current speed in pixels/second, from the most recent two positions."""
        if not self.history:
            return 0.0
        px, py, pt = self.history[-1]
        dt = self.centroid_t - pt
        if dt <= 0:
            return 0.0
        dx = self.centroid[0] - px
        dy = self.centroid[1] - py
        return math.sqrt(dx * dx + dy * dy) / dt

    def horizontal_displacement(self) -> float:
        """Sideways-only displacement from oldest history to current centroid.
        Unlike total_displacement(), this is unaffected by the box's height
        changing (e.g. during a flip/rollover, where the centroid's Y shifts
        purely from the shape change, not real motion)."""
        if not self.history:
            return 0.0
        oldest = self.history[0]
        return abs(self.centroid[0] - oldest[0])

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

    def _update_by_id(self, detections: list[dict], now: float) -> list[Track]:
        """Identity comes from the tracker (ByteTrack); boxes without an id are not yet tracked."""
        seen: set[int] = set()
        for d in detections:
            if d.get("track_id") is None:
                continue
            tid = int(d["track_id"])
            seen.add(tid)
            cent = _centroid(tuple(d["bbox"]))  # type: ignore[arg-type]
            track = self._tracks.get(tid)
            if track is None:
                new_track = Track(
                    track_id=tid,
                    class_name=d["class"],
                    bbox=tuple(d["bbox"]),  # type: ignore[arg-type]
                    centroid=cent,
                    centroid_t=now,
                    history=deque(maxlen=self._history_len),
                )
                new_track.record_aspect_sample()
                new_track.record_area_sample()
                self._tracks[tid] = new_track
                continue
            track.history.append((track.centroid[0], track.centroid[1], track.centroid_t))
            track.centroid = cent
            track.centroid_t = now
            track.bbox = tuple(d["bbox"])  # type: ignore[assignment]
            track.class_name = d["class"]
            track.frames_without_match = 0
            track.record_aspect_sample()
            track.record_area_sample()
        for tid, track in self._tracks.items():
            if tid not in seen:
                track.frames_without_match += 1
        for tid in [tid for tid, t in self._tracks.items() if t.frames_without_match > self._max_lost]:
            del self._tracks[tid]
        return [t for t in self._tracks.values() if t.frames_without_match == 0]

    def update(self, detections: list[dict], now: float | None = None) -> list[Track]:
        """Match detections to existing tracks; create/expire as needed.

        `now` should be a monotonic clock reading, used to compute real px/sec speed;
        it defaults to time.monotonic() so existing callers keep working.

        Returns only tracks that matched a detection this frame.
        """
        now = now if now is not None else time.monotonic()
        if any(d.get("track_id") is not None for d in detections):
            return self._update_by_id(detections, now)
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
                track.history.append((track.centroid[0], track.centroid[1], track.centroid_t))   # save current before overwriting
                track.centroid   = cent
                track.centroid_t = now
                track.bbox       = tuple(det["bbox"])  # type: ignore[assignment]
                track.class_name = det["class"]
                track.frames_without_match = 0
                track.record_aspect_sample()
                track.record_area_sample()
            else:
                track.frames_without_match += 1

        for i, (cent, det) in enumerate(new_items):
            if i not in matched_det:
                hist: Deque[tuple[float, float, float]] = deque(maxlen=self._history_len)
                new_track = Track(
                    track_id=self._next_id,
                    class_name=det["class"],
                    bbox=tuple(det["bbox"]),  # type: ignore[arg-type]
                    centroid=cent,
                    centroid_t=now,
                    history=hist,
                )
                new_track.record_aspect_sample()
                new_track.record_area_sample()
                self._tracks[self._next_id] = new_track
                self._next_id += 1

        for tid in [tid for tid, t in self._tracks.items()
                    if t.frames_without_match > self._max_lost]:
            del self._tracks[tid]

        return [t for t in self._tracks.values() if t.frames_without_match == 0]
