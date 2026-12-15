"""Flags a tracked vehicle that goes from moving to stopped within about a second.

Speed comes from Track.speed_px_s() (pixels/second, from real timestamps — not a
frame count, so it doesn't drift with the camera's actual frame rate). Converting
px/sec to a real-world speed needs a camera calibration (pixels per cm at the
tracked plane) that nothing here provides, so this stays in pixel units.
"""
from __future__ import annotations

import time
from collections import deque
from dataclasses import dataclass

from .vehicle_tracker import Track

MOVING_PX_S  = 40.0   # a track must have reached at least this fast to count as "moving"
STOPPED_PX_S = 8.0     # ...and now be at or below this to count as "stopped"
WINDOW_S     = 1.0     # the drop from moving to stopped must happen within this long
QUIET_S      = 10.0    # don't re-flag the same track again this soon after an alert


@dataclass
class SuddenStopEvent:
    track_id:   int
    class_name: str
    bbox:       tuple[int, int, int, int]
    speed_px_s: float
    peak_px_s:  float


class SpeedAnalyzer:
    """One instance shared across cameras; keeps a short per-track speed history."""

    def __init__(self) -> None:
        self._speed_history: dict[str, dict[int, deque[tuple[float, float]]]] = {}
        self._last_alert:    dict[str, dict[int, float]] = {}

    def check(self, camera_id: str, tracks: list[Track], now: float | None = None) -> list[SuddenStopEvent]:
        now = now if now is not None else time.monotonic()
        hist_map  = self._speed_history.setdefault(camera_id, {})
        alert_map = self._last_alert.setdefault(camera_id, {})

        live_ids = {t.track_id for t in tracks}
        for tid in list(hist_map):
            if tid not in live_ids:
                hist_map.pop(tid, None)
                alert_map.pop(tid, None)

        events: list[SuddenStopEvent] = []
        for track in tracks:
            speed = track.speed_px_s()
            hist = hist_map.setdefault(track.track_id, deque())
            hist.append((now, speed))
            while hist and now - hist[0][0] > WINDOW_S:
                hist.popleft()
            peak = max((s for _, s in hist), default=0.0)

            last = alert_map.get(track.track_id)
            if last is not None and now - last < QUIET_S:
                continue

            if peak >= MOVING_PX_S and speed <= STOPPED_PX_S:
                alert_map[track.track_id] = now
                events.append(SuddenStopEvent(
                    track_id=track.track_id,
                    class_name=track.class_name,
                    bbox=track.bbox,
                    speed_px_s=speed,
                    peak_px_s=peak,
                ))
        return events
