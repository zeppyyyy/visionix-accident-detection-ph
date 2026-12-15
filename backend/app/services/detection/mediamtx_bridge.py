"""Registers each camera's real RTSP source with the local MediaMTX server.

MediaMTX becomes the camera's one real RTSP client: it pulls the stream once and
republishes it both as RTSP (for our own detection pipeline, loopback-only — never
exposed publicly) and as WebRTC (for low-latency browser viewing on the LAN). The
camera's resolved URL, including its password, is sent to MediaMTX over its local
control API and is never written to a file on disk.
"""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request

_API = "http://127.0.0.1:9997"
_LOCAL_RTSP_PORT = 8554
_registered: set[str] = set()


def _safe_path_name(camera_id: str) -> str:
    """MediaMTX path names are restricted to [A-Za-z0-9_-]."""
    return re.sub(r"[^A-Za-z0-9_-]", "_", camera_id)


def local_rtsp_url(camera_id: str) -> str:
    return f"rtsp://127.0.0.1:{_LOCAL_RTSP_PORT}/{_safe_path_name(camera_id)}"


def ensure_registered(camera_id: str, source_url: str) -> str:
    """Register `source_url` with MediaMTX for this camera (once per process).

    Returns the local rtsp:// URL to read frames from instead of the camera
    directly, so MediaMTX is the camera's only RTSP consumer. On any failure
    to reach MediaMTX, returns the original `source_url` unchanged so the
    pipeline still works without MediaMTX running.
    """
    if camera_id in _registered:
        return local_rtsp_url(camera_id)

    path = _safe_path_name(camera_id)
    body = json.dumps({"source": source_url}).encode()
    req = urllib.request.Request(
        f"{_API}/v3/config/paths/add/{path}",
        data=body, method="POST", headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=5):
            pass
        _registered.add(camera_id)
        return local_rtsp_url(camera_id)
    except urllib.error.HTTPError as exc:
        if exc.code == 400:
            # Path already exists, e.g. from a prior MediaMTX run — but its source may be
            # stale (the camera's address can change between runs). Patch it to match
            # what we were just given, rather than silently trusting whatever is there.
            patch_req = urllib.request.Request(
                f"{_API}/v3/config/paths/patch/{path}",
                data=body, method="PATCH", headers={"Content-Type": "application/json"},
            )
            try:
                with urllib.request.urlopen(patch_req, timeout=5):
                    pass
                _registered.add(camera_id)
                return local_rtsp_url(camera_id)
            except Exception as patch_exc:  # noqa: BLE001
                print(f"[mediamtx] could not update source for {camera_id}: {patch_exc}")
        else:
            print(f"[mediamtx] could not register {camera_id}: HTTP {exc.code}")
    except Exception as exc:  # noqa: BLE001 — MediaMTX not running, etc.
        print(f"[mediamtx] could not register {camera_id}: {exc}")
    return source_url
