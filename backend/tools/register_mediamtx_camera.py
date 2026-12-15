"""Register a camera's RTSP source with MediaMTX over its control API.

The resolved URL (with the real password) is sent directly to MediaMTX's API and
is never written to any file on disk or printed — only success/failure is printed.
"""
import sys
import urllib.request
import json

sys.path.insert(0, "D:/Visionix/backend")
from app.db.session import SessionLocal  # noqa: E402
from app.models.device import Camera  # noqa: E402
from app.services.camera_credentials import camera_stream_url  # noqa: E402

MEDIAMTX_API = "http://127.0.0.1:9997"


def register(display_name: str, path_name: str) -> None:
    db = SessionLocal()
    try:
        cam = db.query(Camera).filter(Camera.display_name == display_name).first()
        if cam is None:
            print(f"{display_name}: not found")
            return
        url = camera_stream_url(cam)
    finally:
        db.close()

    body = json.dumps({"source": url}).encode()
    req = urllib.request.Request(
        f"{MEDIAMTX_API}/v3/config/paths/add/{path_name}",
        data=body, method="POST", headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            print(f"{display_name} -> path '{path_name}': HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        print(f"{display_name} -> path '{path_name}': HTTP {exc.code} {exc.reason}")


if __name__ == "__main__":
    register("CCTV01", "cctv01")
