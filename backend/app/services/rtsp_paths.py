"""Known RTSP path families per camera brand (data), sub→main upgrade rules, candidate ordering."""
from __future__ import annotations

import re
from typing import List, Optional, Tuple

from .rtsp_url import normalize_path

BRAND_ORDER = ["hikvision", "dahua", "reolink", "tapo", "uniview", "axis", "foscam", "generic"]
BRAND_LABELS = {
    "hikvision": "Hikvision", "dahua": "Dahua / Amcrest", "reolink": "Reolink",
    "tapo": "TP-Link Tapo / VIGI", "uniview": "Uniview", "axis": "Axis", "foscam": "Foscam",
    "generic": "Other / generic",
}

# (pattern, replacement): a match means the path looks like a SUB stream; the result is its MAIN pair.
_SUB_TO_MAIN = [
    (re.compile(r"^(/Streaming/Channels/)(\d+)02$", re.I), r"\g<1>\g<2>01"),
    (re.compile(r"/sub/", re.I), "/main/"),
    (re.compile(r"(subtype=)1\b", re.I), r"\g<1>0"),
    (re.compile(r"_sub\b", re.I), "_main"),
    (re.compile(r"^/stream2$", re.I), "/stream1"),
    (re.compile(r"^/media/video2$", re.I), "/media/video1"),
    (re.compile(r"^(/unicast/c\d+/)s1(/live)$", re.I), r"\g<1>s0\g<2>"),
    (re.compile(r"^/videoSub$", re.I), "/videoMain"),
]

_SERVER_HINTS = [
    ("hikvision", "hikvision"), ("dahua", "dahua"), ("amcrest", "dahua"), ("reolink", "reolink"),
    ("uniview", "uniview"), ("unv", "uniview"), ("axis", "axis"), ("foscam", "foscam"),
]


def upgrade_to_main(path: str) -> Tuple[str, bool]:
    for pattern, repl in _SUB_TO_MAIN:
        new = pattern.sub(repl, path, count=1)
        if new != path:
            return new, True
    return path, False


def brand_from_server_header(server: Optional[str]) -> Optional[str]:
    low = (server or "").lower()
    for needle, brand in _SERVER_HINTS:
        if needle in low:
            return brand
    return None


def brand_paths(brand: str, channel: int = 1) -> List[str]:
    ch = max(1, int(channel or 1))
    table = {
        "hikvision": ["/Streaming/Channels/{}01".format(ch), "/h264/ch{}/main/av_stream".format(ch)],
        "dahua": ["/cam/realmonitor?channel={}&subtype=0".format(ch)],
        "reolink": ["/h264Preview_{:02d}_main".format(ch), "/Preview_{:02d}_main".format(ch)],
        "tapo": ["/stream1"],
        "uniview": ["/media/video1", "/unicast/c{}/s0/live".format(ch)],
        "axis": ["/axis-media/media.amp"],
        "foscam": ["/videoMain"],
        "generic": ["/stream1", "/live", "/1", "/11", "/h264", "/ch0_0.h264"],
    }
    return list(table.get(brand, []))


def _dedupe(items: List[str]) -> List[str]:
    seen = set()
    out = []
    for it in items:
        if it not in seen:
            seen.add(it)
            out.append(it)
    return out


def candidate_paths(
    brand: str = "auto",
    channel: int = 1,
    server_hint: Optional[str] = None,
    user_path: Optional[str] = None,
) -> List[str]:
    if user_path and user_path.strip():
        original = normalize_path(user_path)
        upgraded, changed = upgrade_to_main(original)
        return [upgraded, original] if changed else [original]

    key = (brand or "auto").lower()
    if key in BRAND_ORDER and key != "generic":
        order = [key] + [b for b in BRAND_ORDER if b != key]
    else:
        order = list(BRAND_ORDER)
    if server_hint in BRAND_ORDER and (key not in BRAND_ORDER or key == "generic"):
        order = [server_hint] + [b for b in order if b != server_hint]

    paths: List[str] = []
    for b in order:
        paths.extend(brand_paths(b, channel))
    return _dedupe(paths)
