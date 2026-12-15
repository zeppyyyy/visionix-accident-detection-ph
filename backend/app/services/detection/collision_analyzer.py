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


def _ground_point_y(bbox: tuple[int, int, int, int]) -> float:
    """Bottom-center Y -- where the object touches the ground, a depth proxy
    independent of the object's own height (unlike the box center)."""
    return float(bbox[3])


def _depth_consistent(
    a: tuple[int, int, int, int],
    b: tuple[int, int, int, int],
    *,
    check_size_ratio: bool,
    size_ratio_min: float,
    vertical_gap_ratio_max: float,
) -> bool:
    """Reject pairs that only look adjacent because of camera perspective --
    a near vehicle and a far vehicle can have overlapping 2D boxes while
    being many real-world metres apart.

    No per-camera calibration (homography) exists, so this is a calibration-
    free approximation for a typical fixed, forward/down-the-road-facing
    CCTV camera, using two depth proxies:

      1. Apparent size: real vehicles have roughly consistent real-world
         size per class, so a box far smaller than its pair's is very
         likely much farther from the camera, not actually beside it.
         Skipped for person/vehicle pairs -- a person's box height isn't
         a valid same-depth comparison against a vehicle's.
      2. Ground-point vertical position: for a road receding into the
         frame, farther objects project higher (smaller Y), closer ones
         lower (larger Y). Two objects at the same real depth should have
         similar bottom-of-box Y regardless of their own height, which is
         why this check still applies to person/vehicle pairs.

    For a more top-down/overhead camera mount these proxies are less
    informative but rarely actively wrong, since most tracked objects then
    sit in a similar size/Y range anyway.
    """
    if check_size_ratio:
        ah = a[3] - a[1]
        bh = b[3] - b[1]
        if ah > 0 and bh > 0:
            size_ratio = min(ah, bh) / max(ah, bh)
            if size_ratio < size_ratio_min:
                return False

    avg_size = _avg_box_size(a, b)
    vertical_gap = abs(_ground_point_y(a) - _ground_point_y(b))
    if vertical_gap > avg_size * vertical_gap_ratio_max:
        return False

    return True


# ── data class ────────────────────────────────────────────────────────────────

@dataclass
class CollisionCandidate:
    vehicles:       list[dict]
    collision_bbox: tuple[int, int, int, int]
    confidence:     float
    tracks:         list[Track] = field(default_factory=list, repr=False)
    # "collision" (two-vehicle, the default) or "rollover" (single vehicle
    # whose shape suddenly deviated from its own established baseline).
    event_type:     str = "collision"


# ── main class ────────────────────────────────────────────────────────────────

class CollisionAnalyzer:
    """One VehicleTracker per camera; shared cooldown table."""

    # ── thresholds — vehicle / vehicle ───────────────────────────────────────
    # Proximity: flag if gap ≤ this fraction of the average box half-diagonal.
    PROXIMITY_RATIO   = 0.8

    # Hard pixel cap: always flag if gap ≤ this regardless of box size.
    PROXIMITY_MAX_PX  = 80

    # Motion/approach thresholds scale with the pair's own box size (not a fixed
    # pixel count) so a toy car filling 40px of frame and a bus filling 400px are
    # held to the same RELATIVE standard -- a fixed pixel threshold would make a
    # small/distant vehicle's real motion invisible while making a large/close
    # vehicle's sensor noise look like movement. A small absolute floor guards
    # against tracker jitter at very small box sizes. Both ratios are calibrated
    # to reduce to the previous fixed values (3.0px motion, 5.0px approach) at a
    # ~100px avg box size, so typical-scale real-vehicle behaviour is unchanged.
    MIN_MOTION_RATIO    = 0.03
    MIN_MOTION_FLOOR_PX = 2.0
    MIN_APPROACH_RATIO    = 0.05
    MIN_APPROACH_FLOOR_PX = 3.0

    # "Full motion" reference for the confidence score below (motion_score=1.0
    # once a vehicle has moved this much of its own box size). Calibrated to
    # reduce to the previous fixed 40px at a ~100px avg box size.
    # Depth-consistency gate (see _depth_consistent docstring): rejects pairs
    # that only look adjacent due to camera perspective. size_ratio_min is
    # permissive on purpose -- partial occlusion and viewing angle already
    # cause real same-depth size variation; this only needs to catch the
    # clearly-different-depth cases.
    DEPTH_SIZE_RATIO_MIN        = 0.4
    DEPTH_VERTICAL_GAP_RATIO_MAX = 1.5

    FULL_MOTION_RATIO    = 0.4
    FULL_MOTION_FLOOR_PX = 2.0

    # One accident = one alert: while collisions keep firing on a camera, or for this
    # many seconds after the last one, further hits belong to the same accident.
    INCIDENT_QUIET_S  = 30.0

    # ── thresholds — person / vehicle (pedestrian accidents) ─────────────────
    # Person boxes are small so avg_size is lower; use a wider proximity ratio.
    PERSON_PROXIMITY_RATIO  = 1.0   # 100% of avg half-diagonal
    PERSON_PROXIMITY_MAX_PX = 80    # same hard cap

    # Same size-relative approach as above (calibrated to reduce to the previous
    # 1.0px / 2.0px fixed values at a ~100px avg box size).
    PERSON_MIN_MOTION_RATIO    = 0.01
    PERSON_MIN_MOTION_FLOOR_PX = 0.5
    PERSON_MIN_APPROACH_RATIO    = 0.02
    PERSON_MIN_APPROACH_FLOOR_PX = 1.0

    # ── thresholds — rollover (single vehicle, no pair needed) ───────────────
    # A vehicle's shape reading this many times different from its own
    # established baseline is treated as a possible flip/rollover -- not a
    # fixed value, so it scales with however that vehicle normally looks
    # rather than assuming every vehicle's "normal" aspect ratio is the same.
    ROLLOVER_ASPECT_DEVIATION_MIN = 1.8
    # A vehicle merely turning still has directed motion; a real rollover
    # culminates in the vehicle no longer moving normally. Reuses the same
    # size-relative motion floor as the collision checks above.
    ROLLOVER_MAX_MOTION_RATIO = 0.05
    ROLLOVER_MAX_MOTION_FLOOR_PX = 3.0

    # ── thresholds — box-merge (single track, no pair needed) ────────────────
    # When two vehicles actually collide, YOLO's NMS sometimes suppresses one
    # of the two overlapping boxes, leaving one surviving track whose box
    # abruptly covers both vehicles. A sudden area jump within the short
    # rolling window (see Track.area_growth_ratio) that gradual
    # approach-the-camera growth wouldn't produce.
    BOX_MERGE_AREA_GROWTH_MIN = 2.2

    def __init__(self) -> None:
        self._trackers:  dict[str, VehicleTracker] = {}
        self._last_hit:  dict[str, float] = {}
        self._alerted:   dict[str, bool] = {}
        self._rollover_alerted: dict[tuple[str, int], bool] = {}
        self._merge_alerted: dict[tuple[str, int], bool] = {}
        # Per-camera opt-out: the depth-consistency check (see _depth_consistent)
        # assumes a forward/road-facing camera where "farther = higher in frame".
        # An overhead/top-down mount (e.g. a demo camera pointed straight down
        # at a table) doesn't have that perspective gradient at all, and the
        # check would wrongly reject real adjacency there. Off by default --
        # the real deployed road cameras keep the check.
        self._depth_check_disabled: set[str] = set()

    def disable_depth_check(self, camera_id: str) -> None:
        """Call for a camera whose mount isn't forward/road-facing (e.g.
        overhead/top-down) -- see _depth_check_disabled above."""
        self._depth_check_disabled.add(camera_id)

    def mark_alerted(self, camera_id: str) -> None:
        """Call once an accident candidate has been saved as an alert."""
        self._alerted[camera_id] = True

    def _check_rollovers(self, camera_id: str, tracks: list[Track]) -> list[CollisionCandidate]:
        """Single-vehicle check: a shape reading drastically different from
        this vehicle's own established baseline, while stopped, suggests a
        flip/rollover rather than a normal viewing-angle change. Fires once
        per track (a flipped vehicle stays flipped -- it shouldn't re-alert
        every frame it remains in that state)."""
        out: list[CollisionCandidate] = []
        for t in tracks:
            if t.class_name == "person":
                continue
            key = (camera_id, t.track_id)
            if self._rollover_alerted.get(key, False):
                continue

            deviation = t.aspect_ratio_deviation()
            if deviation < self.ROLLOVER_ASPECT_DEVIATION_MIN:
                continue

            box_w = t.bbox[2] - t.bbox[0]
            box_h = t.bbox[3] - t.bbox[1]
            avg_size = (box_w + box_h) / 2.0
            max_motion = max(avg_size * self.ROLLOVER_MAX_MOTION_RATIO, self.ROLLOVER_MAX_MOTION_FLOOR_PX)
            if t.horizontal_displacement() > max_motion:
                continue   # still moving normally -- not a rollover, e.g. a turn

            self._rollover_alerted[key] = True
            conf = round(min(0.5 + (deviation - self.ROLLOVER_ASPECT_DEVIATION_MIN) * 0.2, 1.0), 3)
            print(f"[collision/{camera_id}] POSSIBLE ROLLOVER T{t.track_id}({t.class_name}) "
                  f"aspect_deviation={deviation:.2f}x conf={conf}")
            out.append(CollisionCandidate(
                vehicles=[{"class": t.class_name, "plate": "", "color": "",
                           "bbox": list(t.bbox), "track_id": t.track_id}],
                collision_bbox=t.bbox,
                confidence=conf,
                tracks=[t],
                event_type="rollover",
            ))
        return out

    def _check_box_merges(self, camera_id: str, tracks: list[Track]) -> list[CollisionCandidate]:
        """Single-track check: a box growing far faster than gradual
        camera-approach would explain suggests NMS merged two colliding
        vehicles into one surviving detection. Complementary to the pairwise
        proximity check -- that one needs two separate tracks to compare;
        this one catches it exactly when that's no longer possible because
        there's only one track left. Fires once per track."""
        out: list[CollisionCandidate] = []
        for t in tracks:
            if t.class_name == "person":
                continue
            key = (camera_id, t.track_id)
            if self._merge_alerted.get(key, False):
                continue

            growth = t.area_growth_ratio()
            if growth < self.BOX_MERGE_AREA_GROWTH_MIN:
                continue

            self._merge_alerted[key] = True
            conf = round(min(0.5 + (growth - self.BOX_MERGE_AREA_GROWTH_MIN) * 0.15, 1.0), 3)
            print(f"[collision/{camera_id}] POSSIBLE BOX-MERGE COLLISION T{t.track_id}({t.class_name}) "
                  f"area_growth={growth:.2f}x conf={conf}")
            out.append(CollisionCandidate(
                vehicles=[{"class": t.class_name, "plate": "", "color": "",
                           "bbox": list(t.bbox), "track_id": t.track_id}],
                collision_bbox=t.bbox,
                confidence=conf,
                tracks=[t],
                event_type="box_merge",
            ))
        return out

    def analyze(
        self,
        camera_id:  str,
        detections: list[dict],
    ) -> tuple[list[Track], list[CollisionCandidate]]:
        """Return (active_tracks, collision_candidates)."""
        if camera_id not in self._trackers:
            self._trackers[camera_id] = VehicleTracker()
        now = time.monotonic()
        tracks = self._trackers[camera_id].update(detections, now)

        collisions: list[CollisionCandidate] = []

        # Rollover and box-merge are single-vehicle events -- checked even
        # when there's only one (or zero) tracks in frame, unlike the
        # pairwise checks below.
        collisions.extend(self._check_rollovers(camera_id, tracks))
        collisions.extend(self._check_box_merges(camera_id, tracks))

        if len(tracks) >= 2:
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
                    min_motion   = max(avg_size * self.PERSON_MIN_MOTION_RATIO,
                                       self.PERSON_MIN_MOTION_FLOOR_PX)
                    min_approach = max(avg_size * self.PERSON_MIN_APPROACH_RATIO,
                                       self.PERSON_MIN_APPROACH_FLOOR_PX)
                else:
                    prox_limit   = min(avg_size * self.PROXIMITY_RATIO,
                                       self.PROXIMITY_MAX_PX)
                    min_motion   = max(avg_size * self.MIN_MOTION_RATIO,
                                       self.MIN_MOTION_FLOOR_PX)
                    min_approach = max(avg_size * self.MIN_APPROACH_RATIO,
                                       self.MIN_APPROACH_FLOOR_PX)

                print(
                    f"[collision/{camera_id}] "
                    f"T{ta.track_id}({ta.class_name}) <-> T{tb.track_id}({tb.class_name}): "
                    f"gap={gap:.1f}px limit={prox_limit:.1f}px "
                    f"motion_a={ta.total_displacement():.1f} motion_b={tb.total_displacement():.1f}"
                )

                if gap > prox_limit:
                    continue   # too far apart

                if camera_id not in self._depth_check_disabled and not _depth_consistent(
                    ta.bbox, tb.bbox,
                    check_size_ratio=not involves_person,
                    size_ratio_min=self.DEPTH_SIZE_RATIO_MIN,
                    vertical_gap_ratio_max=self.DEPTH_VERTICAL_GAP_RATIO_MAX,
                ):
                    print(f"[collision/{camera_id}] skipped - depth-inconsistent "
                          f"(looks adjacent in 2D, likely far apart in real depth)")
                    continue

                motion_a   = ta.total_displacement()
                motion_b   = tb.total_displacement()
                approach   = ta.approach_speed_to(tb)

                # Right at/after real impact the pair is REBOUNDING apart, not
                # still closing -- a negative `approach` here is the bounce,
                # not evidence nothing happened. Actual contact (gap<=0) with
                # either side genuinely moving is enough on its own; the
                # closing-speed gate is only needed to tell "near but
                # unrelated" apart from "converging" when they AREN'T yet
                # touching.
                touching   = gap <= 0
                moving     = max(motion_a, motion_b) >= min_motion
                converging = approach >= min_approach

                if not (converging or (touching and moving)):
                    print(f"[collision/{camera_id}] skipped - not closing "
                          f"(motion_a={motion_a:.1f}, motion_b={motion_b:.1f}, "
                          f"approach={approach:.1f})")
                    continue

                # Confidence: proximity score + motion bonus. The "full motion"
                # reference scales with box size too (same reasoning as
                # min_motion/min_approach above) -- otherwise a small/distant
                # vehicle could satisfy every gate above and still score low
                # here purely for being small, not for moving less.
                full_motion_px = max(avg_size * self.FULL_MOTION_RATIO, self.FULL_MOTION_FLOOR_PX)
                prox_score   = max(0.0, 1.0 - gap / max(prox_limit, 1))
                motion_score = min(max(motion_a, motion_b) / full_motion_px, 1.0)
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

        if not collisions:
            return tracks, collisions

        prev_hit = self._last_hit.get(camera_id)
        self._last_hit[camera_id] = now
        in_incident = (
            self._alerted.get(camera_id, False)
            and prev_hit is not None
            and now - prev_hit < self.INCIDENT_QUIET_S
        )
        if in_incident:
            return tracks, []

        return tracks, [max(collisions, key=lambda c: c.confidence)]
