import tempfile
import unittest
from pathlib import Path
from unittest import mock

import cv2
import numpy as np

from app.services.detection import frame_buffer as fb


def gradient(w, h, shift):
    x = np.tile(np.linspace(0, 255, w, dtype=np.uint8), (h, 1))
    img = np.stack([np.roll(x, shift, axis=1)] * 3, axis=2)
    return img


class FrameBufferTests(unittest.TestCase):
    def test_buffer_holds_compressed_bytes_not_raw_frames(self):
        buf = fb.FrameBuffer(buffer_seconds=5, fps=10)
        buf.feed("cam", gradient(1920, 1080, 0))
        stored = buf._buffers["cam"][0][1]
        self.assertIsInstance(stored, (bytes, bytearray))
        self.assertLess(len(stored), 1920 * 1080 * 3 / 5)      # far smaller than raw

    def test_save_clip_writes_native_resolution(self):
        with tempfile.TemporaryDirectory() as d:
            with mock.patch.object(fb, "CLIP_DIR", Path(d)):
                buf = fb.FrameBuffer(buffer_seconds=5, fps=10)
                for i in range(12):
                    buf.feed("cam", gradient(1280, 720, i * 5))
                name = buf.save_clip("cam", pre_seconds=5.0)
                self.assertIsNotNone(name)
                cap = cv2.VideoCapture(str(Path(d) / name))
                try:
                    self.assertTrue(cap.isOpened())
                    ok, frame = cap.read()
                    self.assertTrue(ok)
                    self.assertEqual(frame.shape[:2], (720, 1280))
                finally:
                    cap.release()

    def test_save_clip_none_when_empty(self):
        self.assertIsNone(fb.FrameBuffer().save_clip("nobody"))

    def test_old_frames_are_trimmed(self):
        buf = fb.FrameBuffer(buffer_seconds=0.2, fps=10)
        buf.feed("cam", gradient(64, 48, 0))
        import time
        time.sleep(0.35)
        buf.feed("cam", gradient(64, 48, 1))
        self.assertEqual(len(buf._buffers["cam"]), 1)


if __name__ == "__main__":
    unittest.main()
