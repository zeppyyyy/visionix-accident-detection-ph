"""Probe a real camera from the command line (same code path as Add Device → Test connection).

  venv\\Scripts\\python.exe scripts\\probe_camera.py --host 192.168.1.64 --user admin --brand auto
  (password: prompted, or set CAMERA_PASSWORD; it is never printed or logged)
"""
import argparse
import getpass
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault(
    "OPENCV_FFMPEG_CAPTURE_OPTIONS",
    "rtsp_transport;tcp|fflags;nobuffer|flags;low_delay|max_delay;500000|stimeout;5000000",
)

from app.services.camera_probe import ProbeRequest, probe_camera  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser(description="Test a camera and report the first failing stage.")
    ap.add_argument("--host", required=True)
    ap.add_argument("--port", type=int)
    ap.add_argument("--protocol", default="rtsp", choices=["rtsp", "http"])
    ap.add_argument("--user")
    ap.add_argument("--brand", default="auto")
    ap.add_argument("--path", help="stream path (advanced), e.g. /Streaming/Channels/102")
    ap.add_argument("--channel", type=int, default=1)
    ap.add_argument("--json", action="store_true", help="print the raw result as JSON")
    a = ap.parse_args()

    password = os.environ.get("CAMERA_PASSWORD")
    if a.user and password is None:
        password = getpass.getpass("Camera password (hidden): ")

    result = probe_camera(ProbeRequest(
        protocol=a.protocol, host=a.host, port=a.port, username=a.user, password=password,
        brand=a.brand, path=a.path, channel=a.channel,
    ))
    if a.json:
        print(json.dumps(result.to_dict(), indent=2))
    else:
        print("{}  [{}]  {}".format("OK  " if result.ok else "FAIL", result.stage, result.message))
        if result.hint:
            print("hint: " + result.hint)
        if result.url_clean:
            print("stream: " + result.url_clean)
        if result.width:
            print("resolution: {}x{}".format(result.width, result.height))
        if result.upgraded_from_sub:
            print("upgraded from a sub-stream to the main stream")
        print("paths tried: " + ", ".join(result.tried))
    return 0 if result.ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
