import unittest

import numpy as np

from app.services.detection.frame_utils import ai_copy, cap_width, encode_jpeg, group_by_width, should_run_ai


def frame(w, h):
    return np.zeros((h, w, 3), dtype=np.uint8)


class FrameUtilsTests(unittest.TestCase):
    def test_cap_width_downscales_keeping_aspect(self):
        out = cap_width(frame(3840, 2160), 1920)
        self.assertEqual(out.shape[:2], (1080, 1920))

    def test_cap_width_leaves_smaller_frames(self):
        f = frame(1280, 720)
        self.assertIs(cap_width(f, 1920), f)

    def test_cap_width_none_or_zero_means_no_cap(self):
        f = frame(4000, 2000)
        self.assertIs(cap_width(f, 0), f)

    def test_ai_copy_is_640_wide(self):
        self.assertEqual(ai_copy(frame(1920, 1080)).shape[:2], (360, 640))

    def test_ai_copy_leaves_small_frame(self):
        f = frame(320, 240)
        self.assertIs(ai_copy(f), f)

    def test_encode_jpeg(self):
        data = encode_jpeg(frame(64, 48), 80)
        self.assertTrue(data.startswith(b"\xff\xd8"))

    def test_group_by_width_clamps_and_defaults(self):
        q1, q2, q3, q4 = object(), object(), object(), object()
        groups = group_by_width({q1: None, q2: 960, q3: 5000, q4: 100}, 1920)
        self.assertEqual(set(groups), {1920, 960, 160})
        self.assertEqual(set(groups[1920]), {q1, q3})

    def test_should_run_ai(self):
        self.assertTrue(should_run_ai(10.0, 0.0, 5.0))
        self.assertFalse(should_run_ai(10.1, 10.0, 5.0))
        self.assertTrue(should_run_ai(10.2, 10.0, 5.0))
        self.assertTrue(should_run_ai(10.0, 10.0, 0))


if __name__ == "__main__":
    unittest.main()
