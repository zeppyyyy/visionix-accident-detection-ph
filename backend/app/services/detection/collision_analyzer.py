"""Heuristic collision / accident detector.

Collision is declared when two tracked vehicles are in close proximity
AND at least one was moving (or they were rapidly converging).

Why proximity instead of IoU
─────────────────────────────
YOLO uses NMS internally.  When vehicles genuinely overlap (real collision),
NMS suppresses one detection, so IoU between returned boxes is always low.
Edge-gap proximity catches adjacent / touching boxes that NMS still lets through,
and approach-velocity catches converging vehicles before they merge into one box.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field

from .vehicle_tracker import Track, VehicleTracker


# ── geometry helpers ──────────────────────────────────────────────────────────

def _edge_gap(
    a: tuple[int, int, int, int],
    b: tuple[int, int, int, int],
) -> float:
    """Pixel distance between the nearest edges of two bboxes.

    Returns 0 when boxes are touching, negative when overlapping.
    """
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    dx = max(bx1 - ax2, ax1 - bx2, 0)
    dy = max(by1 - ay2, ay1 - by2, 0)
    return math.sqrt(dx * dx + dy * dy)


def _union_bbox(
    a: tuple[int, int, int, int],
    b: tuple[int, int, int, int],
) -> tuple[int, int, int, int]:
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def _avg_box_size(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> float:
    """Average half-diagonal of two boxes — used to normalise proximity threshold."""
    def half_diag(x1: int, y1: int, x2: int, y2: int) -> float:
        return math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2) / 2
    return (half_diag(*a) + half_diag(*b)) / 2


# ── data class ────────────────────────────────────────────────────────────────

@dataclass
class CollisionCandidate:
    vehicles:       list[dict]
    collision_bbox: tuple[int, int, int, int]
    confidence:     float
    tracks:         list[Track] = field(default_factory=list, repr=False)


# ── main class ────────────────────────────────────────────────────────────────

class CollisionAnalyzer:
    """One VehicleTracker per camera; shared cooldown table."""

    # ── thresholds — vehicle / vehicle ───────────────────────────────────────
    # Proximity: flag if gap ≤ this fraction of the average box half-diagonal.
    PROXIMITY_RATIO   = 0.8

    # Hard pixel cap: always flag if gap ≤ this regardless of box size.
    PROXIMITY_MAX_PX  = 80

    # At least one vehicle must have moved this many px total to not be parked.
    MIN_MOTION_PX     = 3.0

    # Or: if the pair converged this fast (px/frame), trigger without motion check.
    MIN_APPROACH_PX   = 5.0

    # Seconds before re-triggering on the same camera.
    COOLDOWN_S        = 8.0

    # ── thresholds — person / vehicle (pedestrian accidents) ─────────────────
    # Person boxes are small so avg_size is lower; use a wider proximity ratio.
    PERSON_PROXIMITY_RATIO  = 1.0   # 100% of avg half-diagonal
    PERSON_PROXIMITY_MAX_PX = 80    # same hard cap

    # Pedestrian can be nearly stationary — the moving vehicle satisfies this.
    PERSON_MIN_MOTION_PX    = 1.0

    # Converging speed threshold is also relaxed for slow-approach scenarios.
    PERSON_MIN_APPROACH_PX  = 2.0

    def __init__(self) -> None:
        self._trackers:  dict[str, VehicleTracker] = {}
        self._cooldowns: dict[str, float] = {}

    def analyze(
        self,
        camera_id:  str,
        detections: list[dict],
    ) -> tuple[list[Track], list[CollisionCandidate]]:
        """Return (active_tracks, collision_candidates)."""
        if camera_id not in self._trackers:
            self._trackers[camera_id] = VehicleTracker()
        tracks = self._trackers[camera_id].update(detections)

        collisions: list[CollisionCandidate] = []

        now = time.monotonic()
        since_last = now - self._cooldowns.get(camera_id, 0.0)
        if since_last < self.COOLDOWN_S:
            return tracks, collisions

        if len(tracks) < 2:
            return tracks, collisions

        print(f"[collision/{camera_id}] checking {len(tracks)} tracks")

        for i in range(len(tracks)):
            for j in range(i + 1, len(tracks)):
                ta, tb = tracks[i], tracks[j]

                # Two pedestrians bumping into each other is not a road accident
                if ta.class_name == "person" and tb.class_name == "person":
                    continue

                gap      = _edge_gap(ta.bbox, tb.bbox)
                avg_size = _avg_box_size(ta.bbox, tb.bbox)

                involves_person = "person" in (ta.class_name, tb.class_name)
                if involves_person:
                    prox_limit   = min(avg_size * self.PERSON_PROXIMITY_RATIO,
                                       self.PERSON_PROXIMITY_MAX_PX)
                    min_motion   = self.PERSON_MIN_MOTION_PX
                    min_approach = self.PERSON_MIN_APPROACH_PX
                else:
                    prox_limit   = min(avg_size * self.PROXIMITY_RATIO,
                                       self.PROXIMITY_MAX_PX)
                    min_motion   = self.MIN_MOTION_PX
                    min_approach = self.MIN_APPROACH_PX

                print(
                    f"[collision/{camera_id}] "
                    f"T{ta.track_id}({ta.class_name}) ↔ T{tb.track_id}({tb.class_name}): "
                    f"gap={gap:.1f}px limit={prox_limit:.1f}px "
                    f"motion_a={ta.total_displacement():.1f} motion_b={tb.total_displacement():.1f}"
                )

                if gap > prox_limit:
                    continue   # too far apart

                motion_a   = ta.total_displacement()
                motion_b   = tb.total_displacement()
                approach   = ta.approach_speed_to(tb)

                is_moving  = motion_a >= min_motion or motion_b >= min_motion
                converging = approach >= min_approach

                if not is_moving and not converging:
                    print(f"[collision/{camera_id}] skipped — both stationary "
                          f"(motion_a={motion_a:.1f}, motion_b={motion_b:.1f}, "
                          f"approach={approach:.1f})")
                    continue

                # Confidence: proximity score + motion bonus
                prox_score   = max(0.0, 1.0 - gap / max(prox_limit, 1))
                motion_score = min(max(motion_a, motion_b) / 40.0, 1.0)
                conf         = round(min(prox_score * 0.7 + motion_score * 0.3, 1.0), 3)

                print(f"[collision/{camera_id}] COLLISION DETECTED! conf={conf}")
                collisions.append(CollisionCandidate(
                    vehicles=[
                        {"class": ta.class_name, "plate": "", "color": "",
                         "bbox": list(ta.bbox), "track_id": ta.track_id},
                        {"class": tb.class_name, "plate": "", "color": "",
                         "bbox": list(tb.bbox), "track_id": tb.track_id},
                    ],
                    collision_bbox=_union_bbox(ta.bbox, tb.bbox),
                    confidence=conf,
                    tracks=[ta, tb],
                ))

        if collisions:
            self._cooldowns[camera_id] = now

        return tracks, collisions
