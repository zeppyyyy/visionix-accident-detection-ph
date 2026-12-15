import unittest
from unittest import mock

from app.services.detection import collision_analyzer as ca


class _Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def monotonic(self) -> float:
        return self.t


def _cars(*boxes):
    return [{"class": "car", "confidence": 0.9, "bbox": list(b), "plate": ""} for b in boxes]


def _approach(start_x: int, steps: int = 4):
    """Car A drives toward a parked car B (boxes 60x40, 40px apart at the start)."""
    return [((start_x + 10 * i, 50, start_x + 10 * i + 60, 90), (start_x + 100, 50, start_x + 160, 90))
            for i in range(steps)]


class CollisionIncidentTests(unittest.TestCase):
    def setUp(self):
        self.clock = _Clock()
        self.patch = mock.patch.object(ca, "time", self.clock)
        self.patch.start()
        self.analyzer = ca.CollisionAnalyzer()

    def tearDown(self):
        self.patch.stop()

    def _feed(self, frames):
        results = []
        for a, b in frames:
            self.clock.t += 0.2
            _, cols = self.analyzer.analyze("cam", _cars(a, b))
            results.append(cols)
        return results

    def test_one_candidate_per_frame_even_with_several_pairs(self):
        frames = []
        for i in range(4):
            x = 10 * i
            frames.append((
                (x, 50, x + 60, 90), (100, 50, 160, 90),      # pair 1 on row y=50
                (x, 200, x + 60, 240), (100, 200, 160, 240),  # pair 2 on row y=200
            ))
        best_per_frame = []
        for boxes in frames:
            self.clock.t += 0.2
            _, cols = self.analyzer.analyze("cam", _cars(*boxes))
            best_per_frame.append(len(cols))
        self.assertTrue(any(best_per_frame), "both pairs approaching should produce a candidate")
        self.assertTrue(all(n <= 1 for n in best_per_frame))

    def test_no_new_candidate_while_same_accident_is_alerted(self):
        first = self._feed(_approach(0))
        hits = [c for c in first if c]
        self.assertTrue(hits, "approaching cars should produce a candidate")

        self.analyzer.mark_alerted("cam")
        second = self._feed(_approach(0))
        self.assertEqual([c for c in second if c], [], "same accident must not alert again")

    def test_new_candidate_allowed_after_quiet_period(self):
        self._feed(_approach(0))
        self.analyzer.mark_alerted("cam")

        self.clock.t += ca.CollisionAnalyzer.INCIDENT_QUIET_S + 1
        later = self._feed(_approach(0))
        self.assertTrue(any(later), "a new accident after the quiet period must alert")


if __name__ == "__main__":
    unittest.main()
