"""Serve local video files as looping, real-time MJPEG streams for test cameras.

Each route is /<slug>.mjpg. The camera pipeline reads these like any HTTP camera.
Run: python tools/test_video_server.py  (listens on 127.0.0.1:9100)
"""
from __future__ import annotations

import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2

VIDEO_DIR = "D:/accident_videos"
PORT = 9100
OUT_FPS = 10
OUT_WIDTH = 960
STREAMS = {
    "cebu-collision": "Road Accident Caught on Camera in Cebu, Philippines #ridesafealways #drivesafe.mp4",
    "cyberabad-accident": "Road Safety_ What are the causes of this accident __ Cyberabad Traffic Police.mp4",
    "culasi-tricycle-motor": "Tricycle and motorcycle collide at crossing in Culasi, Antique, Philippines.mp4",
    "munoz-tricycle-canal": "Tricycle driver crashes into canal after distraction in Muñoz, Nueva Ecija, Philippines.mp4",
    "truck": "truck.mp4",
    "truck-vs-tricycle": "truckvstricycle.mp4",
    "realistic-highway-crash": "Realistic Highway Car Crashes #11.mp4",
}
BOUNDARY = b"--frame"


def _paths() -> dict[str, str]:
    return {slug: f"{VIDEO_DIR}/{name}" for slug, name in STREAMS.items()}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802
        slug = self.path.lstrip("/").removesuffix(".mjpg")
        path = _paths().get(slug)
        if path is None:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
        self.end_headers()
        try:
            while True:
                cap = cv2.VideoCapture(path)
                fps = cap.get(cv2.CAP_PROP_FPS) or 25
                step = max(1, round(fps / OUT_FPS))
                period = step / fps
                idx = 0
                while True:
                    t0 = time.monotonic()
                    if idx % step:
                        if not cap.grab():
                            break
                        idx += 1
                        continue
                    ok, frame = cap.read()
                    if not ok:
                        break
                    idx += 1
                    frame = cv2.resize(frame, (OUT_WIDTH, round(frame.shape[0] * OUT_WIDTH / frame.shape[1])))
                    ok, jpg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
                    if not ok:
                        continue
                    self.wfile.write(BOUNDARY + b"\r\nContent-Type: image/jpeg\r\n\r\n")
                    self.wfile.write(jpg.tobytes() + b"\r\n")
                    time.sleep(max(0.0, period - (time.monotonic() - t0)))
                cap.release()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, *_args) -> None:
        return


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
