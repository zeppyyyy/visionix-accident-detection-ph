# Add Device — Universal RTSP, Auto-Format, Always-HD, Always-On Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add any RTSP/HTTP camera from a structured form (host, port, username, password, brand), have the system build/encode/verify the URL, pick the highest-resolution stream, keep credentials encrypted, stream/record HD end to end, and keep every saved camera running.

**Architecture:** Pure helpers (URL build/parse/redact, brand path table, RTSP client with Basic/Digest, credential encryption) sit under `backend/app/services/`; a staged `camera_probe` composes them; the API gains `POST /devices/cameras/probe` and a structured create; the streaming path is split into an HD frame (preview, clip buffer, snapshots) and a 640px copy for the AI; boot starts all saved cameras. Frontend gets a structured Add Device form with a Test-connection result.

**Tech Stack:** Python 3.9.13 (venv), FastAPI 0.104, pydantic 2.5, SQLAlchemy 2.0, Alembic 1.16, OpenCV 4.13, `cryptography` (Fernet); React 19 + TypeScript 6 (strict) + Vite + Tailwind v3. Tests: stdlib `unittest`.

**Spec:** `docs/superpowers/specs/2026-09-24-add-device-universal-rtsp-hd-design.md` (read it first).

## Global Constraints

- **Python 3.9.13 only.** No `X | None` in anything evaluated at runtime (pydantic models, dataclass field types are fine only with `from __future__ import annotations`); use `Optional[...]`. No `match` statements. No `str.removeprefix`.
- **Never store, return or log a camera password in the clear.** Passwords are encrypted with Fernet; API responses carry the clean URL (no credentials), `has_credentials`, `width`, `height` only; every log/error path uses `redact_url`.
- **Backend tests:** `unittest` only, in `backend/tests/`, run with `cd D:\Visionix\backend && venv\Scripts\python.exe -m unittest discover -s tests -t . -v`. Do not install `pytest`. New test files must not need a network, AWS, a real camera or the real database (use the fake RTSP server, temp SQLite, stubs).
- **No new frontend dependencies.** `frontend/package.json` must not change. Backend gets exactly one new dependency: `cryptography` (already installed) added to `requirements.txt`.
- **Do not touch:** other pages, the Reports feature, AWS/KVS provisioning logic (`kvs_service.py`), or the real database. The Alembic revision is **written and unit-tested but NOT applied** to the user's live database by any task (the user applies it; Task 14 hands off the command).
- **AI accuracy/latency unchanged:** the AI still receives a 640px-wide frame at ≤ `AI_MAX_FPS`; detection payload `frame_size` stays in AI-frame coordinates.
- **Status vocabulary:** real-camera compatibility, HD image quality and multi-camera load are `IMPLEMENTED_NOT_VERIFIED` — never claim them verified (no camera/ffmpeg here).
- Frontend: `tsc` baseline is **11 pre-existing errors** (none under `components/modals`, `api`, `types`, `lib`); tasks must leave it at 11. Frontend has `strict` on (TS 6.0.2), `noUnusedLocals`, `erasableSyntaxOnly`, `verbatimModuleSyntax`.
- Dev servers are stopped/started by the user; tasks never start/stop them. Frontend module transforms can be checked with `curl` only if a dev server happens to be running (skip if not).
- Branch: create `add-device-rtsp` from `main` before Task 1: `git checkout -b add-device-rtsp`.

## Plan deviations from the spec (rulings made while planning)

1. **`unittest` (stdlib), not pytest** — `pytest` is not installed and the C: drive is nearly full; the spec already says stdlib `unittest`.
2. **Plate/colour crops keep using the 640px AI frame** in this iteration (bboxes are in AI-frame space). HD plate crops are a possible follow-up, deliberately not done here.
3. **The probe endpoint always answers HTTP 200** with `{ok, stage, message, hint, …}`; `POST /devices/cameras` answers 422 with `detail = {stage, message, hint}` on failure (frontend `request()` is updated to read object details).
4. **Existing cameras are not auto-migrated at plan time** — only the Alembic revision is written; applying it is the user's step.

## File Structure

Create: `backend/tests/__init__.py`, `backend/tests/fake_rtsp_server.py`, `backend/tests/support.py`; `backend/tests/test_rtsp_url.py`, `test_rtsp_paths.py`, `test_rtsp_client.py`, `test_camera_credentials.py`, `test_camera_probe.py`, `test_legacy_split.py`, `test_devices_api.py`, `test_frame_utils.py`, `test_frame_buffer.py`; `backend/app/services/rtsp_url.py`, `rtsp_paths.py`, `rtsp_client.py`, `camera_credentials.py`, `camera_probe.py`; `backend/app/services/detection/frame_utils.py`; `backend/alembic/versions/b3f9c2a17d54_add_camera_credentials_and_resolution.py`; `backend/scripts/probe_camera.py`; `frontend/src/lib/streamUrl.ts`.

Modify: `backend/app/core/config.py`, `backend/requirements.txt`, `backend/.env.example`, `.gitignore`, `backend/app/models/device.py`, `backend/app/repositories/device_repository.py`, `backend/app/schemas/device.py`, `backend/app/api/v1/devices.py`, `backend/app/services/device_service.py` (unused after Task 8 — leave the file, stop importing `validate_stream`), `backend/app/services/detection/{stream_handler,frame_buffer,detection_manager}.py`, `backend/app/main.py`; frontend `types/device.ts`, `api/devices.ts`, `components/modals/AddDeviceModal.tsx`, `pages/dashboard/components/CCTVCard.tsx`, `pages/monitoring/MonitoringPage.tsx`.

---

### Task 1: Config, dependency, ignore rules, test package

**Files:**
- Modify: `backend/app/core/config.py`, `backend/requirements.txt`, `backend/.env.example`, `.gitignore`
- Create: `backend/tests/__init__.py` (empty)

**Interfaces:** Produces `settings.STREAM_MAX_WIDTH:int`, `TILE_PREVIEW_WIDTH:int`, `AI_MAX_FPS:float`, `PROBE_TIMEOUT:float`, `PROBE_MAX_CONCURRENT:int`, `CAMERA_SECRET_KEY:Optional[str]` (all env-overridable).

- [ ] **Step 1: Add settings** — in `backend/app/core/config.py`, inside `class Settings:`, directly after the `DEV_MODE` line, add:

```python
    # ── Add Device / streaming (docs/superpowers/specs/2026-09-24-add-device-universal-rtsp-hd-design.md) ──
    STREAM_MAX_WIDTH: int      = int(os.getenv("STREAM_MAX_WIDTH", "1920"))      # HD cap for preview/clips/snapshots
    TILE_PREVIEW_WIDTH: int    = int(os.getenv("TILE_PREVIEW_WIDTH", "960"))     # dashboard tile preview width
    AI_MAX_FPS: float          = float(os.getenv("AI_MAX_FPS", "5"))             # per-camera AI inference rate cap
    PROBE_TIMEOUT: float       = float(os.getenv("PROBE_TIMEOUT", "30"))         # overall probe budget (seconds)
    PROBE_MAX_CONCURRENT: int  = int(os.getenv("PROBE_MAX_CONCURRENT", "3"))
    CAMERA_SECRET_KEY: "str | None" = os.getenv("CAMERA_SECRET_KEY")            # Fernet key (required in production)
```

(`config.py` already has `from __future__ import annotations`, so the annotation is never evaluated on 3.9; the string form is used defensively.)

- [ ] **Step 2:** In `backend/requirements.txt` add the line `cryptography>=42.0.0` after the `alembic` line.
- [ ] **Step 3:** In `backend/.env.example` append:

```
# Encrypts stored camera passwords. Generate once and keep a backup:
#   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
CAMERA_SECRET_KEY=
```

- [ ] **Step 4:** In the repo root `.gitignore`, under the "Environment / secrets" block add the line `backend/.camera_key`.
- [ ] **Step 5:** Create empty `backend/tests/__init__.py`.
- [ ] **Step 6: Verify** — `cd backend && venv\Scripts\python.exe -c "from app.core.config import settings; print(settings.STREAM_MAX_WIDTH, settings.AI_MAX_FPS, settings.CAMERA_SECRET_KEY)"` → `1920 5.0 None`. `venv\Scripts\python.exe -m unittest discover -s tests -t . 2>&1 | tail -3` → `Ran 0 tests` (OK).
- [ ] **Step 7: Commit** — `git add backend/app/core/config.py backend/requirements.txt backend/.env.example .gitignore backend/tests/__init__.py && git commit -m "feat(devices): add streaming/probe settings, cryptography dependency, camera key ignore"`

---

### Task 2: URL build / parse / redact (pure)

**Files:** Create `backend/app/services/rtsp_url.py`, `backend/tests/test_rtsp_url.py`.

**Interfaces:** Produces `DEFAULT_PORTS`, `ParsedStreamUrl(scheme, host, port, username, password, path)`, `normalize_path(path)`, `build_stream_url(scheme, host, port=None, username=None, password=None, path="/")`, `parse_stream_url(url, default_scheme="rtsp")`, `redact_url(text)`, `strip_credentials(url)`.

- [ ] **Step 1: Write the failing test** `backend/tests/test_rtsp_url.py`:

```python
import unittest

from app.services.rtsp_url import (
    ParsedStreamUrl, build_stream_url, normalize_path, parse_stream_url,
    redact_url, strip_credentials,
)


class BuildTests(unittest.TestCase):
    def test_basic_defaults(self):
        self.assertEqual(build_stream_url("rtsp", "192.168.1.20"), "rtsp://192.168.1.20:554/")

    def test_credentials_are_percent_encoded(self):
        url = build_stream_url("rtsp", "10.0.0.5", 554, "adm in", "p@ss:w/rd#1", "/Streaming/Channels/101")
        self.assertEqual(url, "rtsp://adm%20in:p%40ss%3Aw%2Frd%231@10.0.0.5:554/Streaming/Channels/101")

    def test_username_without_password(self):
        self.assertEqual(build_stream_url("rtsp", "h", 554, "user", None, "/x"), "rtsp://user@h:554/x")

    def test_ipv6_is_bracketed(self):
        self.assertEqual(build_stream_url("rtsp", "fe80::1", 8554, None, None, "/s"), "rtsp://[fe80::1]:8554/s")

    def test_query_string_kept(self):
        self.assertEqual(
            build_stream_url("rtsp", "h", 554, None, None, "cam/realmonitor?channel=1&subtype=0"),
            "rtsp://h:554/cam/realmonitor?channel=1&subtype=0",
        )

    def test_empty_host_rejected(self):
        with self.assertRaises(ValueError):
            build_stream_url("rtsp", "  ")

    def test_http_default_port(self):
        self.assertEqual(build_stream_url("http", "cam.local", None, None, None, "/stream"), "http://cam.local:80/stream")


class NormalizePathTests(unittest.TestCase):
    def test_leading_slash_and_collapse(self):
        self.assertEqual(normalize_path("Streaming//Channels///101"), "/Streaming/Channels/101")

    def test_empty_is_root(self):
        self.assertEqual(normalize_path("  "), "/")
        self.assertEqual(normalize_path(None), "/")

    def test_query_untouched(self):
        self.assertEqual(normalize_path("/a//b?x=1//2"), "/a/b?x=1//2")


class ParseTests(unittest.TestCase):
    def test_full_url(self):
        p = parse_stream_url("rtsp://admin:12345@192.168.1.64:554/Streaming/Channels/101")
        self.assertEqual(p, ParsedStreamUrl("rtsp", "192.168.1.64", 554, "admin", "12345", "/Streaming/Channels/101"))

    def test_at_sign_in_password_splits_at_last_at(self):
        p = parse_stream_url("rtsp://admin:pa@ss@10.0.0.9/live")
        self.assertEqual((p.username, p.password, p.host, p.port, p.path), ("admin", "pa@ss", "10.0.0.9", 554, "/live"))

    def test_percent_encoded_credentials_decoded(self):
        p = parse_stream_url("rtsp://a%20b:p%40ss%3A1@h:8554/x")
        self.assertEqual((p.username, p.password, p.port), ("a b", "p@ss:1", 8554))

    def test_colon_in_password_kept(self):
        p = parse_stream_url("rtsp://user:pa:ss@h/x")
        self.assertEqual((p.username, p.password), ("user", "pa:ss"))

    def test_missing_scheme_gets_default(self):
        p = parse_stream_url("192.168.1.20:8554/stream1")
        self.assertEqual((p.scheme, p.host, p.port, p.path), ("rtsp", "192.168.1.20", 8554, "/stream1"))

    def test_ipv6_with_port(self):
        p = parse_stream_url("rtsp://[fe80::1]:8554/s")
        self.assertEqual((p.host, p.port, p.path), ("fe80::1", 8554, "/s"))

    def test_no_path_becomes_root(self):
        self.assertEqual(parse_stream_url("rtsp://h").path, "/")

    def test_http_scheme(self):
        p = parse_stream_url("http://192.168.1.5:81/stream")
        self.assertEqual((p.scheme, p.port), ("http", 81))

    def test_whitespace_trimmed(self):
        self.assertEqual(parse_stream_url("  rtsp://h/x \n").host, "h")

    def test_invalid_port(self):
        with self.assertRaises(ValueError):
            parse_stream_url("rtsp://h:99999/x")
        with self.assertRaises(ValueError):
            parse_stream_url("rtsp://h:abc/x")

    def test_empty_rejected(self):
        with self.assertRaises(ValueError):
            parse_stream_url("   ")

    def test_roundtrip_with_build(self):
        url = build_stream_url("rtsp", "10.1.2.3", 554, "u@x", "p/w", "/cam/realmonitor?channel=1&subtype=0")
        p = parse_stream_url(url)
        self.assertEqual((p.username, p.password, p.host, p.port, p.path),
                         ("u@x", "p/w", "10.1.2.3", 554, "/cam/realmonitor?channel=1&subtype=0"))


class RedactTests(unittest.TestCase):
    def test_redacts_credentials(self):
        self.assertEqual(redact_url("open rtsp://admin:p@ss@10.0.0.1:554/x failed"), "open rtsp://***@10.0.0.1:554/x failed")

    def test_leaves_clean_urls(self):
        self.assertEqual(redact_url("rtsp://10.0.0.1:554/x"), "rtsp://10.0.0.1:554/x")

    def test_none_safe(self):
        self.assertEqual(redact_url(None), "")

    def test_strip_credentials(self):
        self.assertEqual(strip_credentials("rtsp://a:b@h:8554/x?y=1"), "rtsp://h:8554/x?y=1")


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run to confirm it fails** — `cd backend && venv\Scripts\python.exe -m unittest tests.test_rtsp_url -v` → ImportError/ModuleNotFoundError for `app.services.rtsp_url`.
- [ ] **Step 3: Write `backend/app/services/rtsp_url.py`:**

```python
"""Pure helpers to build, parse and redact camera stream URLs (no I/O)."""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional
from urllib.parse import quote, unquote

DEFAULT_PORTS = {"rtsp": 554, "rtsps": 322, "http": 80, "https": 443}
_SCHEME_RE = re.compile(r"^([A-Za-z][A-Za-z0-9+.-]*)://")
_CRED_RE = re.compile(r"(?i)((?:rtsp|rtsps|http|https)://)[^/\s]*@")


@dataclass(frozen=True)
class ParsedStreamUrl:
    scheme: str
    host: str
    port: int
    username: Optional[str]
    password: Optional[str]
    path: str  # always starts with "/", may carry a ?query


def _bracket(host: str) -> str:
    return "[{}]".format(host) if ":" in host and not host.startswith("[") else host


def normalize_path(path: Optional[str]) -> str:
    path = (path or "").strip()
    if not path:
        return "/"
    base, sep, query = path.partition("?")
    if not base.startswith("/"):
        base = "/" + base
    base = re.sub(r"/{2,}", "/", base)
    return base + sep + query


def build_stream_url(
    scheme: str,
    host: str,
    port: Optional[int] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    path: Optional[str] = "/",
) -> str:
    scheme = (scheme or "rtsp").lower()
    host = (host or "").strip()
    if not host:
        raise ValueError("Host is required")
    port = port or DEFAULT_PORTS.get(scheme, 554)
    userinfo = ""
    if username:
        userinfo = quote(username, safe="")
        if password:
            userinfo += ":" + quote(password, safe="")
        userinfo += "@"
    return "{}://{}{}:{}{}".format(scheme, userinfo, _bracket(host), port, normalize_path(path))


def _parse_hostport(hostport: str, scheme: str):
    host, port = hostport, None
    if hostport.startswith("["):
        end = hostport.find("]")
        if end == -1:
            raise ValueError("Invalid IPv6 address")
        host, tail = hostport[1:end], hostport[end + 1:]
        if tail:
            if not tail.startswith(":") or not tail[1:].isdigit():
                raise ValueError("Invalid port")
            port = int(tail[1:])
    elif hostport.count(":") == 1:
        h, _, p = hostport.partition(":")
        if not p.isdigit():
            raise ValueError("Invalid port")
        host, port = h, int(p)
    # more than one colon without brackets: treat as a bare IPv6 host, no port
    if not host:
        raise ValueError("Host is required")
    if port is not None and not (1 <= port <= 65535):
        raise ValueError("Port must be between 1 and 65535")
    return host, port or DEFAULT_PORTS.get(scheme, 554)


def parse_stream_url(url: str, default_scheme: str = "rtsp") -> ParsedStreamUrl:
    """Split a camera URL. The credentials end at the LAST '@' before the first '/',
    so an unencoded '@' in the password is tolerated. (A raw '/' in a password is not.)"""
    raw = (url or "").strip()
    if not raw:
        raise ValueError("URL is empty")
    m = _SCHEME_RE.match(raw)
    scheme = m.group(1).lower() if m else default_scheme.lower()
    rest = raw[m.end():] if m else raw

    slash = rest.find("/")
    authority = rest if slash == -1 else rest[:slash]
    path = "" if slash == -1 else rest[slash:]
    if "?" in authority and "@" not in authority.partition("?")[2]:
        authority, _, qs = authority.partition("?")
        path = "/?" + qs

    at = authority.rfind("@")
    userinfo, hostport = ("", authority) if at == -1 else (authority[:at], authority[at + 1:])
    user, sep, pw = userinfo.partition(":")
    username = unquote(user) if user else None
    password = unquote(pw) if sep and pw else None
    host, port = _parse_hostport(hostport, scheme)
    return ParsedStreamUrl(scheme, host, port, username, password, normalize_path(path))


def redact_url(text: Optional[str]) -> str:
    """Replace credentials in any URL(s) inside `text` with ***."""
    return _CRED_RE.sub(r"\1***@", text or "")


def strip_credentials(url: str) -> str:
    p = parse_stream_url(url)
    return build_stream_url(p.scheme, p.host, p.port, None, None, p.path)
```

- [ ] **Step 4: Run to confirm it passes** — `venv\Scripts\python.exe -m unittest tests.test_rtsp_url -v` → all OK. Fix the SOURCE if a test fails, unless the expectation is arithmetically wrong (recheck by hand first).
- [ ] **Step 5: Commit** — `git add backend/app/services/rtsp_url.py backend/tests/test_rtsp_url.py && git commit -m "feat(devices): add RTSP/HTTP URL builder, parser and credential redaction"`

---

### Task 3: Brand path table and sub→main upgrade (pure)

**Files:** Create `backend/app/services/rtsp_paths.py`, `backend/tests/test_rtsp_paths.py`.

**Interfaces:** Consumes `normalize_path` (Task 2). Produces `BRAND_ORDER`, `BRAND_LABELS`, `upgrade_to_main(path) -> (str, bool)`, `brand_from_server_header(server) -> Optional[str]`, `brand_paths(brand, channel=1) -> list[str]`, `candidate_paths(brand="auto", channel=1, server_hint=None, user_path=None) -> list[str]`.

- [ ] **Step 1: Write the failing test** `backend/tests/test_rtsp_paths.py`:

```python
import unittest

from app.services.rtsp_paths import (
    BRAND_ORDER, brand_from_server_header, brand_paths, candidate_paths, upgrade_to_main,
)


class UpgradeTests(unittest.TestCase):
    def test_hikvision_sub_to_main(self):
        self.assertEqual(upgrade_to_main("/Streaming/Channels/102"), ("/Streaming/Channels/101", True))
        self.assertEqual(upgrade_to_main("/Streaming/Channels/202"), ("/Streaming/Channels/201", True))
        self.assertEqual(upgrade_to_main("/Streaming/Channels/1002"), ("/Streaming/Channels/1001", True))

    def test_hikvision_main_unchanged(self):
        self.assertEqual(upgrade_to_main("/Streaming/Channels/101"), ("/Streaming/Channels/101", False))

    def test_hikvision_h264_sub(self):
        self.assertEqual(upgrade_to_main("/h264/ch1/sub/av_stream"), ("/h264/ch1/main/av_stream", True))

    def test_dahua_subtype(self):
        self.assertEqual(
            upgrade_to_main("/cam/realmonitor?channel=1&subtype=1"),
            ("/cam/realmonitor?channel=1&subtype=0", True),
        )

    def test_reolink(self):
        self.assertEqual(upgrade_to_main("/h264Preview_01_sub"), ("/h264Preview_01_main", True))
        self.assertEqual(upgrade_to_main("/Preview_02_sub"), ("/Preview_02_main", True))

    def test_tapo(self):
        self.assertEqual(upgrade_to_main("/stream2"), ("/stream1", True))

    def test_uniview(self):
        self.assertEqual(upgrade_to_main("/media/video2"), ("/media/video1", True))
        self.assertEqual(upgrade_to_main("/unicast/c1/s1/live"), ("/unicast/c1/s0/live", True))

    def test_foscam(self):
        self.assertEqual(upgrade_to_main("/videoSub"), ("/videoMain", True))

    def test_unknown_path_untouched(self):
        self.assertEqual(upgrade_to_main("/something/else"), ("/something/else", False))


class HeaderTests(unittest.TestCase):
    def test_known(self):
        self.assertEqual(brand_from_server_header("Hikvision-Webs"), "hikvision")
        self.assertEqual(brand_from_server_header("Dahua Rtsp Server 2.0"), "dahua")
        self.assertEqual(brand_from_server_header("Reolink RTSP"), "reolink")

    def test_unknown(self):
        self.assertIsNone(brand_from_server_header("Fake RTSP Server"))
        self.assertIsNone(brand_from_server_header(""))


class CandidateTests(unittest.TestCase):
    def test_auto_order_starts_with_hikvision_and_has_no_duplicates(self):
        c = candidate_paths("auto")
        self.assertEqual(c[0], "/Streaming/Channels/101")
        self.assertEqual(len(c), len(set(c)))
        self.assertIn("/cam/realmonitor?channel=1&subtype=0", c)
        self.assertIn("/stream1", c)

    def test_server_hint_moves_brand_first(self):
        c = candidate_paths("auto", server_hint="dahua")
        self.assertEqual(c[0], "/cam/realmonitor?channel=1&subtype=0")

    def test_specific_brand_first_then_generic_fallbacks(self):
        c = candidate_paths("reolink")
        self.assertEqual(c[:2], ["/h264Preview_01_main", "/Preview_01_main"])
        self.assertIn("/stream1", c)

    def test_channel_substitution(self):
        self.assertEqual(brand_paths("hikvision", 3)[0], "/Streaming/Channels/301")
        self.assertEqual(brand_paths("dahua", 2)[0], "/cam/realmonitor?channel=2&subtype=0")
        self.assertEqual(brand_paths("reolink", 2)[0], "/h264Preview_02_main")

    def test_unknown_brand_treated_as_auto(self):
        self.assertEqual(candidate_paths("other"), candidate_paths("auto"))
        self.assertEqual(candidate_paths("nonsense"), candidate_paths("auto"))

    def test_user_path_sub_upgrade_lists_main_then_original(self):
        self.assertEqual(candidate_paths("auto", user_path="/Streaming/Channels/102"),
                         ["/Streaming/Channels/101", "/Streaming/Channels/102"])

    def test_user_path_main_only(self):
        self.assertEqual(candidate_paths("auto", user_path="/live"), ["/live"])

    def test_user_path_is_normalized(self):
        self.assertEqual(candidate_paths("auto", user_path="live//ch1"), ["/live/ch1"])

    def test_brand_order_constant(self):
        self.assertEqual(BRAND_ORDER[0], "hikvision")
        self.assertEqual(BRAND_ORDER[-1], "generic")


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run to confirm failure** (`ModuleNotFoundError: app.services.rtsp_paths`).
- [ ] **Step 3: Write `backend/app/services/rtsp_paths.py`:**

```python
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
```

Note: `candidate_paths("other")`/`("nonsense")` fall to the auto order because `"other" not in BRAND_ORDER`.

- [ ] **Step 4: Run** — `venv\Scripts\python.exe -m unittest tests.test_rtsp_paths -v` → OK.
- [ ] **Step 5: Commit** — `git add backend/app/services/rtsp_paths.py backend/tests/test_rtsp_paths.py && git commit -m "feat(devices): add brand RTSP path table, sub-to-main upgrade and candidate ordering"`

---

### Task 4: RTSP client (OPTIONS/DESCRIBE, Basic/Digest) + fake server

**Files:** Create `backend/app/services/rtsp_client.py`, `backend/tests/fake_rtsp_server.py`, `backend/tests/test_rtsp_client.py`.

**Interfaces:** Produces `RtspError`, `RtspResponse(status, reason, headers, body, challenges)`, `parse_response(raw)`, `parse_challenge(value)`, `pick_challenge(challenges)`, `basic_header(user, pw)`, `digest_response(username, password, method, uri, realm, nonce, qop=None, nc="00000001", cnonce="")`, `digest_header(...)`, `DescribeOutcome(status, reason, server, auth_used, credentials_rejected, needs_auth)`, `describe(host, port, path, username, password, timeout)`. Test helper `FakeRtspServer(users, paths, auth, server_header)` with `.start()->port`, `.stop()`, `.describes`, `.credentialed_describes`.

- [ ] **Step 1: Write `backend/tests/fake_rtsp_server.py`:**

```python
"""A tiny fake RTSP server for tests: OPTIONS + DESCRIBE with none/basic/digest auth."""
import base64
import re
import socket
import threading

from app.services.rtsp_client import digest_response

SDP = "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=Fake\r\nm=video 0 RTP/AVP 96\r\na=rtpmap:96 H264/90000\r\n"
REALM, NONCE = "fake", "abc123nonce"


class FakeRtspServer:
    def __init__(self, users=None, paths=None, auth="digest", server_header="Fake RTSP Server"):
        self.users = dict(users or {})
        self.paths = set(paths or [])
        self.auth = auth
        self.server_header = server_header
        self.describes = []          # [(path, had_authorization_header)]
        self.port = 0
        self._sock = None
        self._stop = threading.Event()

    @property
    def credentialed_describes(self):
        return sum(1 for _, a in self.describes if a)

    def start(self):
        s = socket.socket()
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(("127.0.0.1", 0))
        s.listen(16)
        s.settimeout(0.2)
        self._sock = s
        self.port = s.getsockname()[1]
        threading.Thread(target=self._accept_loop, daemon=True).start()
        return self.port

    def stop(self):
        self._stop.set()
        try:
            self._sock.close()
        except Exception:
            pass

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, *exc):
        self.stop()

    def _accept_loop(self):
        while not self._stop.is_set():
            try:
                conn, _ = self._sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            threading.Thread(target=self._serve, args=(conn,), daemon=True).start()

    def _serve(self, conn):
        conn.settimeout(2.0)
        buf = b""
        try:
            while not self._stop.is_set():
                while b"\r\n\r\n" not in buf:
                    chunk = conn.recv(4096)
                    if not chunk:
                        return
                    buf += chunk
                head, _, buf = buf.partition(b"\r\n\r\n")
                self._handle(conn, head.decode("latin-1"))
        except (socket.timeout, OSError):
            pass
        finally:
            conn.close()

    def _handle(self, conn, head):
        lines = head.split("\r\n")
        method, url, _ = lines[0].split(" ", 2)
        headers = {}
        for line in lines[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()
        cseq = headers.get("cseq", "0")
        path = re.sub(r"^rtsp://[^/]+", "", url)
        if method == "OPTIONS":
            self._send(conn, 200, "OK", cseq, {"Public": "OPTIONS, DESCRIBE"})
        elif method == "DESCRIBE":
            self._describe(conn, url, path, headers, cseq)
        else:
            self._send(conn, 405, "Method Not Allowed", cseq)

    def _challenge(self):
        if self.auth == "basic":
            return 'Basic realm="{}"'.format(REALM)
        return 'Digest realm="{}", nonce="{}", qop="auth"'.format(REALM, NONCE)

    def _valid(self, authz, url):
        scheme, _, rest = authz.partition(" ")
        if scheme.lower() == "basic" and self.auth == "basic":
            try:
                user, _, pw = base64.b64decode(rest).decode().partition(":")
            except Exception:
                return False
            return self.users.get(user) == pw
        if scheme.lower() == "digest" and self.auth == "digest":
            params = {m.group(1).lower(): (m.group(3) if m.group(3) is not None else m.group(2))
                      for m in re.finditer(r'(\w+)=("([^"]*)"|[^,\s]*)', rest)}
            user = params.get("username", "")
            if user not in self.users:
                return False
            expected = digest_response(
                user, self.users[user], "DESCRIBE", params.get("uri", url), REALM, NONCE,
                qop=params.get("qop"), nc=params.get("nc", ""), cnonce=params.get("cnonce", ""),
            )
            return params.get("response") == expected
        return False

    def _describe(self, conn, url, path, headers, cseq):
        authz = headers.get("authorization")
        self.describes.append((path, bool(authz)))
        if self.auth != "none":
            if not authz or not self._valid(authz, url):
                return self._send(conn, 401, "Unauthorized", cseq, {"WWW-Authenticate": self._challenge()})
        if path in self.paths:
            return self._send(conn, 200, "OK", cseq, {"Content-Type": "application/sdp"}, SDP)
        return self._send(conn, 404, "Not Found", cseq)

    def _send(self, conn, code, reason, cseq, extra=None, body=""):
        lines = ["RTSP/1.0 {} {}".format(code, reason), "CSeq: {}".format(cseq),
                 "Server: {}".format(self.server_header)]
        for k, v in (extra or {}).items():
            lines.append("{}: {}".format(k, v))
        lines.append("Content-Length: {}".format(len(body)))
        conn.sendall(("\r\n".join(lines) + "\r\n\r\n" + body).encode("latin-1"))
```

- [ ] **Step 2: Write the failing test** `backend/tests/test_rtsp_client.py`:

```python
import unittest

from app.services.rtsp_client import (
    RtspError, basic_header, describe, digest_response, parse_challenge, parse_response, pick_challenge,
)
from tests.fake_rtsp_server import FakeRtspServer


class ParseTests(unittest.TestCase):
    def test_parse_response(self):
        raw = (b"RTSP/1.0 401 Unauthorized\r\nCSeq: 2\r\nServer: Hikvision-Webs\r\n"
               b"WWW-Authenticate: Basic realm=\"x\"\r\nWWW-Authenticate: Digest realm=\"x\", nonce=\"n\"\r\n\r\n")
        r = parse_response(raw)
        self.assertEqual((r.status, r.reason), (401, "Unauthorized"))
        self.assertEqual(r.headers["server"], "Hikvision-Webs")
        self.assertEqual(len(r.challenges), 2)

    def test_parse_response_rejects_garbage(self):
        with self.assertRaises(RtspError):
            parse_response(b"HTTP/1.1 200 OK\r\n\r\n")

    def test_parse_challenge_and_pick_prefers_digest(self):
        scheme, params = parse_challenge('Digest realm="cam", nonce="abc", qop="auth,auth-int", opaque="o"')
        self.assertEqual(scheme, "digest")
        self.assertEqual((params["realm"], params["nonce"], params["opaque"]), ("cam", "abc", "o"))
        picked = pick_challenge(['Basic realm="x"', 'Digest realm="x", nonce="n"'])
        self.assertEqual(picked[0], "digest")
        self.assertEqual(pick_challenge(['Basic realm="x"'])[0], "basic")
        self.assertIsNone(pick_challenge([]))

    def test_basic_header(self):
        self.assertEqual(basic_header("Aladdin", "open sesame"), "Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==")

    def test_digest_known_answer_rfc2617(self):
        r = digest_response("Mufasa", "Circle Of Life", "GET", "/dir/index.html",
                            "testrealm@host.com", "dcd98b7102dd2f0e8b11d0f600bfb0c093",
                            qop="auth", nc="00000001", cnonce="0a4f113b")
        self.assertEqual(r, "6629fae49393a05397450978507c4ef1")


class DescribeTests(unittest.TestCase):
    def test_open_camera_no_auth(self):
        with FakeRtspServer(paths=["/live"], auth="none", server_header="Dahua Rtsp Server") as s:
            out = describe("127.0.0.1", s.port, "/live", None, None, 3.0)
        self.assertEqual((out.status, out.auth_used, out.credentials_rejected, out.needs_auth), (200, "none", False, False))
        self.assertEqual(out.server, "Dahua Rtsp Server")

    def test_digest_ok(self):
        with FakeRtspServer(users={"admin": "p@ss:w/rd"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "p@ss:w/rd", 3.0)
        self.assertEqual((out.status, out.auth_used), (200, "digest"))

    def test_basic_ok(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/x"], auth="basic") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "pw", 3.0)
        self.assertEqual((out.status, out.auth_used), (200, "basic"))

    def test_wrong_password_is_rejected_after_one_credentialed_attempt(self):
        with FakeRtspServer(users={"admin": "right"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", "admin", "wrong", 3.0)
            attempts = s.credentialed_describes
        self.assertTrue(out.credentials_rejected)
        self.assertEqual(out.status, 401)
        self.assertEqual(attempts, 1)

    def test_needs_auth_when_no_credentials_given(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/x", None, None, 3.0)
        self.assertTrue(out.needs_auth)
        self.assertFalse(out.credentials_rejected)

    def test_wrong_path_404(self):
        with FakeRtspServer(users={"a": "b"}, paths=["/x"], auth="digest") as s:
            out = describe("127.0.0.1", s.port, "/nope", "a", "b", 3.0)
        self.assertEqual(out.status, 404)
        self.assertFalse(out.credentials_rejected)

    def test_query_string_path(self):
        p = "/cam/realmonitor?channel=1&subtype=0"
        with FakeRtspServer(users={"a": "b"}, paths=[p], auth="digest") as s:
            out = describe("127.0.0.1", s.port, p, "a", "b", 3.0)
        self.assertEqual(out.status, 200)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 3: Run to confirm failure** (`ModuleNotFoundError: app.services.rtsp_client`).
- [ ] **Step 4: Write `backend/app/services/rtsp_client.py`:**

```python
"""Minimal blocking RTSP client: OPTIONS/DESCRIBE with Basic or Digest auth (probe use only)."""
from __future__ import annotations

import base64
import hashlib
import os
import re
import socket
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

USER_AGENT = "VisionixProbe/1.0"


class RtspError(Exception):
    pass


@dataclass
class RtspResponse:
    status: int
    reason: str
    headers: Dict[str, str]
    body: str = ""
    challenges: List[str] = field(default_factory=list)


def parse_response(raw: bytes) -> RtspResponse:
    head, _, body = raw.partition(b"\r\n\r\n")
    lines = head.decode("latin-1").split("\r\n")
    m = re.match(r"^RTSP/\d\.\d\s+(\d{3})\s*(.*)$", lines[0])
    if not m:
        raise RtspError("Not an RTSP response: {!r}".format(lines[0][:60]))
    headers: Dict[str, str] = {}
    challenges: List[str] = []
    for line in lines[1:]:
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        k, v = k.strip().lower(), v.strip()
        headers[k] = v
        if k == "www-authenticate":
            challenges.append(v)
    return RtspResponse(int(m.group(1)), m.group(2).strip(), headers, body.decode("latin-1"), challenges)


def parse_challenge(value: str) -> Tuple[str, Dict[str, str]]:
    scheme, _, rest = value.strip().partition(" ")
    params = {}
    for m in re.finditer(r'(\w+)=("([^"]*)"|[^,\s]*)', rest):
        params[m.group(1).lower()] = m.group(3) if m.group(3) is not None else m.group(2)
    return scheme.lower(), params


def pick_challenge(challenges: List[str]) -> Optional[Tuple[str, Dict[str, str]]]:
    parsed = [parse_challenge(c) for c in challenges]
    for scheme, params in parsed:
        if scheme == "digest":
            return scheme, params
    for scheme, params in parsed:
        if scheme == "basic":
            return scheme, params
    return None


def basic_header(username: str, password: str) -> str:
    return "Basic " + base64.b64encode("{}:{}".format(username, password).encode("utf-8")).decode("ascii")


def _md5(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def digest_response(username, password, method, uri, realm, nonce, qop=None, nc="00000001", cnonce=""):
    ha1 = _md5("{}:{}:{}".format(username, realm, password))
    ha2 = _md5("{}:{}".format(method, uri))
    if qop:
        return _md5("{}:{}:{}:{}:{}:{}".format(ha1, nonce, nc, cnonce, qop, ha2))
    return _md5("{}:{}:{}".format(ha1, nonce, ha2))


def digest_header(username, password, method, uri, params: Dict[str, str]) -> str:
    realm, nonce = params.get("realm", ""), params.get("nonce", "")
    qop_offered = params.get("qop", "")
    qop = "auth" if "auth" in [q.strip() for q in qop_offered.split(",")] else None
    nc, cnonce = "00000001", os.urandom(8).hex()
    response = digest_response(username, password, method, uri, realm, nonce, qop, nc, cnonce)
    parts = ['username="{}"'.format(username), 'realm="{}"'.format(realm), 'nonce="{}"'.format(nonce),
             'uri="{}"'.format(uri), 'response="{}"'.format(response)]
    if params.get("opaque"):
        parts.append('opaque="{}"'.format(params["opaque"]))
    if qop:
        parts += ["qop=auth", "nc={}".format(nc), 'cnonce="{}"'.format(cnonce)]
    return "Digest " + ", ".join(parts)


class RtspConnection:
    def __init__(self, host: str, port: int, timeout: float = 4.0) -> None:
        self._sock = socket.create_connection((host, port), timeout=timeout)
        self._sock.settimeout(timeout)
        self._cseq = 0

    def request(self, method: str, url: str, headers: Optional[Dict[str, str]] = None) -> RtspResponse:
        self._cseq += 1
        lines = ["{} {} RTSP/1.0".format(method, url), "CSeq: {}".format(self._cseq),
                 "User-Agent: {}".format(USER_AGENT)]
        for k, v in (headers or {}).items():
            lines.append("{}: {}".format(k, v))
        self._sock.sendall(("\r\n".join(lines) + "\r\n\r\n").encode("latin-1"))
        return self._read_response()

    def _read_response(self) -> RtspResponse:
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self._sock.recv(4096)
            if not chunk:
                raise RtspError("Connection closed by camera")
            buf += chunk
            if len(buf) > 65536:
                raise RtspError("Response too large")
        head, _, rest = buf.partition(b"\r\n\r\n")
        m = re.search(rb"(?i)content-length:\s*(\d+)", head)
        need = int(m.group(1)) if m else 0
        while len(rest) < need and need <= 65536:
            chunk = self._sock.recv(4096)
            if not chunk:
                break
            rest += chunk
        return parse_response(head + b"\r\n\r\n" + rest)

    def close(self) -> None:
        try:
            self._sock.close()
        except OSError:
            pass


@dataclass
class DescribeOutcome:
    status: int
    reason: str
    server: str
    auth_used: str            # "none" | "basic" | "digest"
    credentials_rejected: bool
    needs_auth: bool


def _bracket(host: str) -> str:
    return "[{}]".format(host) if ":" in host and not host.startswith("[") else host


def describe(host: str, port: int, path: str, username: Optional[str], password: Optional[str],
             timeout: float = 4.0) -> DescribeOutcome:
    """DESCRIBE `path`. Credentials are sent at most ONCE (only after a 401 challenge); a second
    401 means they were rejected and the caller must stop probing (accounts can lock)."""
    url = "rtsp://{}:{}{}".format(_bracket(host), port, path)
    conn = RtspConnection(host, port, timeout)
    try:
        server = ""
        try:
            server = conn.request("OPTIONS", url).headers.get("server", "")
        except (RtspError, OSError):
            conn.close()
            conn = RtspConnection(host, port, timeout)

        accept = {"Accept": "application/sdp"}
        resp = conn.request("DESCRIBE", url, accept)
        server = resp.headers.get("server", server)
        if resp.status != 401:
            return DescribeOutcome(resp.status, resp.reason, server, "none", False, False)

        challenge = pick_challenge(resp.challenges)
        if not username or challenge is None:
            return DescribeOutcome(401, resp.reason, server, "none", False, True)

        scheme, params = challenge
        headers = dict(accept)
        headers["Authorization"] = (basic_header(username, password or "") if scheme == "basic"
                                    else digest_header(username, password or "", "DESCRIBE", url, params))
        try:
            second = conn.request("DESCRIBE", url, headers)
        except (RtspError, OSError):
            conn.close()
            conn = RtspConnection(host, port, timeout)
            second = conn.request("DESCRIBE", url, headers)
        server = second.headers.get("server", server)
        if second.status in (401, 403):
            return DescribeOutcome(second.status, second.reason, server, scheme, True, False)
        return DescribeOutcome(second.status, second.reason, server, scheme, False, False)
    finally:
        conn.close()
```

- [ ] **Step 5: Run** — `venv\Scripts\python.exe -m unittest tests.test_rtsp_client -v` → all OK (the fake server imports `digest_response` from the module under test; expected). If the RFC known-answer assertion fails, the digest formula is wrong — fix the source (`response = MD5(HA1:nonce:nc:cnonce:qop:HA2)`).
- [ ] **Step 6: Commit** — `git add backend/app/services/rtsp_client.py backend/tests/fake_rtsp_server.py backend/tests/test_rtsp_client.py && git commit -m "feat(devices): add RTSP DESCRIBE client with Basic/Digest auth and a fake server for tests"`

---

### Task 5: Credential encryption and runtime URL assembly

**Files:** Create `backend/app/services/camera_credentials.py`, `backend/tests/test_camera_credentials.py`, `backend/tests/test_legacy_split.py`.

**Interfaces:** Consumes Task 2. Produces `CredentialError`, `KEY_FILE`, `encrypt(plain, key=None)`, `decrypt(token, key=None)`, `camera_stream_url(camera, key=None)`, `split_legacy_credentials(url) -> (clean_url, username|None, password|None)`.

- [ ] **Step 1: Write the failing tests.**

`backend/tests/test_camera_credentials.py`:

```python
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from cryptography.fernet import Fernet

from app.services import camera_credentials as cc


class CryptoTests(unittest.TestCase):
    def test_roundtrip(self):
        key = Fernet.generate_key()
        token = cc.encrypt("p@ss:w/rd", key)
        self.assertNotIn("p@ss", token)
        self.assertEqual(cc.decrypt(token, key), "p@ss:w/rd")

    def test_wrong_key_raises(self):
        token = cc.encrypt("secret", Fernet.generate_key())
        with self.assertRaises(cc.CredentialError):
            cc.decrypt(token, Fernet.generate_key())

    def test_garbage_token_raises(self):
        with self.assertRaises(cc.CredentialError):
            cc.decrypt("not-a-token", Fernet.generate_key())

    def test_dev_key_file_generated_once(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / ".camera_key"
            with mock.patch.object(cc, "KEY_FILE", path), mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", None):
                t = cc.encrypt("x")
                self.assertTrue(path.exists())
                first = path.read_bytes()
                self.assertEqual(cc.decrypt(t), "x")
                cc.encrypt("y")
                self.assertEqual(path.read_bytes(), first)

    def test_env_key_wins_over_file(self):
        key = Fernet.generate_key()
        with mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", key.decode()):
            self.assertEqual(cc.decrypt(cc.encrypt("v")), "v")
            self.assertEqual(cc.decrypt(cc.encrypt("v"), key), "v")


class StreamUrlTests(unittest.TestCase):
    def test_assembles_encoded_credentials(self):
        key = Fernet.generate_key()
        cam = SimpleNamespace(stream_url="rtsp://10.0.0.5:554/Streaming/Channels/101",
                              username="admin", password_enc=cc.encrypt("p@ss:w/rd", key))
        self.assertEqual(cc.camera_stream_url(cam, key),
                         "rtsp://admin:p%40ss%3Aw%2Frd@10.0.0.5:554/Streaming/Channels/101")

    def test_no_credentials_returns_clean_url(self):
        cam = SimpleNamespace(stream_url="rtsp://10.0.0.5:554/live", username=None, password_enc=None)
        self.assertEqual(cc.camera_stream_url(cam), "rtsp://10.0.0.5:554/live")

    def test_username_only(self):
        cam = SimpleNamespace(stream_url="rtsp://h:554/x", username="viewer", password_enc=None)
        self.assertEqual(cc.camera_stream_url(cam), "rtsp://viewer@h:554/x")

    def test_undecryptable_password_raises(self):
        cam = SimpleNamespace(stream_url="rtsp://h:554/x", username="u",
                              password_enc=cc.encrypt("p", Fernet.generate_key()))
        with self.assertRaises(cc.CredentialError):
            cc.camera_stream_url(cam, Fernet.generate_key())


if __name__ == "__main__":
    unittest.main()
```

`backend/tests/test_legacy_split.py`:

```python
import unittest

from app.services.camera_credentials import split_legacy_credentials


class LegacySplitTests(unittest.TestCase):
    def test_rtsp_with_credentials(self):
        self.assertEqual(split_legacy_credentials("rtsp://admin:pa@ss@10.0.0.9/live"),
                         ("rtsp://10.0.0.9:554/live", "admin", "pa@ss"))

    def test_already_clean(self):
        self.assertEqual(split_legacy_credentials("rtsp://10.0.0.9:8554/live"),
                         ("rtsp://10.0.0.9:8554/live", None, None))

    def test_http_with_credentials(self):
        self.assertEqual(split_legacy_credentials("http://u:p@192.168.1.5:81/stream"),
                         ("http://192.168.1.5:81/stream", "u", "p"))

    def test_unparseable_is_left_alone(self):
        self.assertEqual(split_legacy_credentials("not a url ::"), ("not a url ::", None, None))


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run to confirm failure.**
- [ ] **Step 3: Write `backend/app/services/camera_credentials.py`:**

```python
"""Encrypt/decrypt camera passwords (Fernet) and assemble the runtime stream URL."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Optional, Tuple

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings
from .rtsp_url import build_stream_url, parse_stream_url

KEY_FILE = Path(__file__).parents[2] / ".camera_key"   # backend/.camera_key (git-ignored, dev fallback)


class CredentialError(Exception):
    pass


def _key(key: Optional[bytes] = None) -> bytes:
    if key:
        return key
    if settings.CAMERA_SECRET_KEY:
        return settings.CAMERA_SECRET_KEY.encode()
    if KEY_FILE.exists():
        return KEY_FILE.read_bytes().strip()
    new = Fernet.generate_key()
    KEY_FILE.write_bytes(new)
    try:
        os.chmod(KEY_FILE, 0o600)
    except OSError:
        pass
    return new


def encrypt(plain: str, key: Optional[bytes] = None) -> str:
    return Fernet(_key(key)).encrypt(plain.encode("utf-8")).decode("ascii")


def decrypt(token: str, key: Optional[bytes] = None) -> str:
    try:
        return Fernet(_key(key)).decrypt(token.encode("ascii")).decode("utf-8")
    except (InvalidToken, ValueError, TypeError) as exc:
        raise CredentialError("Stored camera password cannot be decrypted (wrong or missing key)") from exc


def camera_stream_url(camera, key: Optional[bytes] = None) -> str:
    """Full authenticated URL for the stream reader ONLY — never log, store or return it."""
    p = parse_stream_url(camera.stream_url)
    username = getattr(camera, "username", None)
    if not username:
        return build_stream_url(p.scheme, p.host, p.port, None, None, p.path)
    token = getattr(camera, "password_enc", None)
    password = decrypt(token, key) if token else None
    return build_stream_url(p.scheme, p.host, p.port, username, password, p.path)


def split_legacy_credentials(url: str) -> Tuple[str, Optional[str], Optional[str]]:
    """Split a legacy URL with embedded credentials into (clean_url, username, password)."""
    try:
        p = parse_stream_url(url)
    except ValueError:
        return url, None, None
    if not p.username:
        return url, None, None
    return build_stream_url(p.scheme, p.host, p.port, None, None, p.path), p.username, p.password
```

Note `split_legacy_credentials("rtsp://10.0.0.9:8554/live")` (already clean, no username) returns the input untouched — matches the test.

- [ ] **Step 4: Run** — `venv\Scripts\python.exe -m unittest tests.test_camera_credentials tests.test_legacy_split -v` → OK.
- [ ] **Step 5: Commit** — `git add backend/app/services/camera_credentials.py backend/tests/test_camera_credentials.py backend/tests/test_legacy_split.py && git commit -m "feat(devices): add Fernet camera credential encryption and runtime URL assembly"`

---

### Task 6: Staged camera probe

**Files:** Create `backend/app/services/camera_probe.py`, `backend/tests/test_camera_probe.py`.

**Interfaces:** Consumes Tasks 2, 3, 4. Produces `ProbeRequest`, `ProbeResult` (`.to_dict()`), stage constants, `is_blocked_host(host)`, `default_frame_reader(url, timeout)`, `probe_camera(req, *, describe_fn=describe, frame_reader=default_frame_reader)`.

- [ ] **Step 1: Write the failing test** `backend/tests/test_camera_probe.py`:

```python
import re
import socket
import threading
import unittest
from unittest import mock

from app.services import camera_probe as cp
from app.services.camera_probe import ProbeRequest, probe_camera
from tests.fake_rtsp_server import FakeRtspServer


def sizes_reader(table):
    """frame_reader stub: table maps a URL path -> (w, h) or None."""
    def reader(url, timeout):
        path = re.sub(r"^rtsp://[^/]+", "", url)
        return table.get(path)
    return reader


def req(port, **kw):
    base = dict(protocol="rtsp", host="127.0.0.1", port=port, username="admin", password="pw", brand="auto")
    base.update(kw)
    return ProbeRequest(**base)


class ProbeTests(unittest.TestCase):
    def test_auto_finds_hikvision_main(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/Streaming/Channels/101"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({"/Streaming/Channels/101": (1920, 1080)}))
        self.assertTrue(r.ok)
        self.assertEqual((r.stage, r.width, r.height), ("ok", 1920, 1080))
        self.assertEqual(r.url_clean, "rtsp://127.0.0.1:{}/Streaming/Channels/101".format(s.port))
        self.assertNotIn("pw", str(r.to_dict()))

    def test_wrong_password_stops_after_one_credentialed_describe(self):
        with FakeRtspServer(users={"admin": "right"}, paths=["/Streaming/Channels/101"]) as s:
            r = probe_camera(req(s.port, password="wrong"), frame_reader=sizes_reader({}))
            attempts = s.credentialed_describes
        self.assertFalse(r.ok)
        self.assertEqual(r.stage, "auth")
        self.assertIn("rejected", r.message.lower())
        self.assertEqual(attempts, 1)

    def test_requires_credentials_when_none_given(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/live"]) as s:
            r = probe_camera(req(s.port, username=None, password=None), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "auth"))
        self.assertIn("username", r.message.lower())

    def test_no_known_path(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/weird/path"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "path"))
        self.assertGreater(len(r.tried), 5)

    def test_live_path_but_no_video(self):
        with FakeRtspServer(users={"admin": "pw"}, paths=["/stream1"]) as s:
            r = probe_camera(req(s.port), frame_reader=sizes_reader({"/stream1": None}))
        self.assertEqual((r.ok, r.stage), (False, "decode"))

    def test_user_sub_path_upgraded_to_larger_main(self):
        table = {"/Streaming/Channels/101": (1920, 1080), "/Streaming/Channels/102": (640, 360)}
        with FakeRtspServer(users={"admin": "pw"}, paths=list(table)) as s:
            r = probe_camera(req(s.port, path="/Streaming/Channels/102"), frame_reader=sizes_reader(table))
        self.assertTrue(r.ok)
        self.assertTrue(r.upgraded_from_sub)
        self.assertEqual((r.width, r.height), (1920, 1080))
        self.assertTrue(r.url_clean.endswith("/Streaming/Channels/101"))

    def test_user_sub_path_kept_when_main_missing(self):
        table = {"/Streaming/Channels/102": (640, 360)}
        with FakeRtspServer(users={"admin": "pw"}, paths=list(table)) as s:
            r = probe_camera(req(s.port, path="/Streaming/Channels/102"), frame_reader=sizes_reader(table))
        self.assertTrue(r.ok)
        self.assertFalse(r.upgraded_from_sub)
        self.assertTrue(r.url_clean.endswith("/Streaming/Channels/102"))
        self.assertIn("low", r.hint.lower())

    def test_connection_refused(self):
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()
        r = probe_camera(req(port), frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "tcp"))
        self.assertIn("closed", r.message.lower())

    def test_dns_failure(self):
        r = probe_camera(ProbeRequest(protocol="rtsp", host="no-such-host.invalid", port=554),
                         frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "dns"))

    def test_metadata_address_blocked(self):
        r = probe_camera(ProbeRequest(protocol="rtsp", host="169.254.169.254", port=554),
                         frame_reader=sizes_reader({}))
        self.assertEqual((r.ok, r.stage), (False, "input"))

    def test_bad_input(self):
        self.assertEqual(probe_camera(ProbeRequest(protocol="rtsp", host="  ")).stage, "input")
        self.assertEqual(probe_camera(ProbeRequest(protocol="rtsp", host="h", port=70000)).stage, "input")

    def test_busy_when_all_slots_taken(self):
        sem = threading.BoundedSemaphore(1)
        sem.acquire()
        with mock.patch.object(cp, "_probe_slots", sem), mock.patch.object(cp, "SLOT_WAIT_SECONDS", 0.05):
            r = probe_camera(ProbeRequest(protocol="rtsp", host="127.0.0.1", port=554))
        self.assertEqual((r.ok, r.stage), (False, "busy"))

    def test_http_camera_only_needs_reachable_port(self):
        srv = socket.socket()
        srv.bind(("127.0.0.1", 0))
        srv.listen(1)
        port = srv.getsockname()[1]
        try:
            r = probe_camera(ProbeRequest(protocol="http", host="127.0.0.1", port=port, path="/stream"),
                             frame_reader=sizes_reader({}))
        finally:
            srv.close()
        self.assertTrue(r.ok)
        self.assertEqual(r.url_clean, "http://127.0.0.1:{}/stream".format(port))


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run to confirm failure** (`ModuleNotFoundError: app.services.camera_probe`).
- [ ] **Step 3: Write `backend/app/services/camera_probe.py`:**

```python
"""Staged camera probe: input → dns → tcp → rtsp(auth/path) → decode → ok. Never returns a password."""
from __future__ import annotations

import ipaddress
import socket
import threading
import time
from dataclasses import asdict, dataclass, field
from typing import Callable, List, Optional, Tuple

from app.core.config import settings
from .rtsp_client import RtspError, describe
from .rtsp_paths import brand_from_server_header, candidate_paths
from .rtsp_url import build_stream_url, normalize_path, redact_url

STAGE_INPUT, STAGE_DNS, STAGE_TCP = "input", "dns", "tcp"
STAGE_AUTH, STAGE_PATH, STAGE_RTSP = "auth", "path", "rtsp"
STAGE_DECODE, STAGE_OK, STAGE_BUSY = "decode", "ok", "busy"

TCP_TIMEOUT = 3.0
DESCRIBE_TIMEOUT = 4.0
FRAME_TIMEOUT = 8.0
MAX_DECODE_CANDIDATES = 4
SLOT_WAIT_SECONDS = 2.0
_probe_slots = threading.BoundedSemaphore(max(1, settings.PROBE_MAX_CONCURRENT))

FrameReader = Callable[[str, float], Optional[Tuple[int, int]]]


@dataclass
class ProbeRequest:
    protocol: str = "rtsp"
    host: str = ""
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    brand: str = "auto"
    path: Optional[str] = None
    channel: int = 1


@dataclass
class ProbeResult:
    ok: bool
    stage: str
    message: str
    hint: str = ""
    url_clean: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    upgraded_from_sub: bool = False
    brand_guess: Optional[str] = None
    tried: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


def is_blocked_host(host: str, infos=None) -> Optional[str]:
    """Reject link-local / cloud-metadata / multicast / unspecified targets (SSRF guard)."""
    addrs = []
    try:
        addrs.append(ipaddress.ip_address(host.strip("[]")))
    except ValueError:
        for info in infos or []:
            try:
                addrs.append(ipaddress.ip_address(info[4][0].split("%")[0]))
            except ValueError:
                pass
    for ip in addrs:
        if ip.is_link_local or ip.is_multicast or ip.is_unspecified:
            return "This address ({}) is not allowed as a camera target.".format(ip)
    return None


def default_frame_reader(url: str, timeout: float) -> Optional[Tuple[int, int]]:
    """Open the stream with OpenCV/FFmpeg and return (width, height) of one decoded frame."""
    try:
        import cv2  # noqa: PLC0415
        cap = cv2.VideoCapture()
        cap.set(cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, int(timeout * 1000))
        cap.set(cv2.CAP_PROP_READ_TIMEOUT_MSEC, int(timeout * 1000))
        cap.open(url, cv2.CAP_FFMPEG)
        try:
            if not cap.isOpened():
                return None
            ok, frame = cap.read()
            if not ok or frame is None:
                return None
            h, w = frame.shape[:2]
            return int(w), int(h)
        finally:
            cap.release()
    except Exception:  # noqa: BLE001
        return None


def _fail(stage, message, hint="", tried=None) -> ProbeResult:
    return ProbeResult(False, stage, message, hint, tried=list(tried or []))


def probe_camera(
    req: ProbeRequest,
    *,
    describe_fn=describe,
    frame_reader: FrameReader = default_frame_reader,
) -> ProbeResult:
    if not _probe_slots.acquire(timeout=SLOT_WAIT_SECONDS):
        return _fail(STAGE_BUSY, "Too many connection tests are running.", "Wait a few seconds and try again.")
    try:
        return _probe(req, describe_fn, frame_reader)
    finally:
        _probe_slots.release()


def _probe(req: ProbeRequest, describe_fn, frame_reader: FrameReader) -> ProbeResult:
    started = time.monotonic()
    protocol = (req.protocol or "rtsp").lower()
    host = (req.host or "").strip()
    if not host:
        return _fail(STAGE_INPUT, "Enter the camera's IP address or host name.")
    port = req.port or (554 if protocol == "rtsp" else 80)
    if not (1 <= int(port) <= 65535):
        return _fail(STAGE_INPUT, "Port must be between 1 and 65535.")

    # dns
    try:
        infos = socket.getaddrinfo(host.strip("[]"), port, type=socket.SOCK_STREAM)
    except socket.gaierror:
        return _fail(STAGE_DNS, "Cannot resolve the host name '{}'.".format(host),
                     "Check the spelling, or use the camera's IP address.")
    blocked = is_blocked_host(host, infos)
    if blocked:
        return _fail(STAGE_INPUT, blocked)

    # tcp
    try:
        socket.create_connection((host.strip("[]"), int(port)), timeout=TCP_TIMEOUT).close()
    except ConnectionRefusedError:
        return _fail(STAGE_TCP, "Port {} is closed on {}.".format(port, host),
                     "RTSP may be disabled on the camera, or it uses a different port.")
    except (socket.timeout, OSError):
        return _fail(STAGE_TCP, "{} is not reachable from this PC.".format(host),
                     "It may be powered off, have a different IP, or be on a different/isolated network "
                     "(for example behind a Wi-Fi repeater with client isolation).")

    if protocol != "rtsp":
        url_clean = build_stream_url(protocol, host, int(port), None, None, req.path or "/")
        size = frame_reader(url_clean, FRAME_TIMEOUT) if (req.username is None) else None
        return ProbeResult(True, STAGE_OK, "Camera is reachable.",
                           url_clean=url_clean, width=size[0] if size else None, height=size[1] if size else None)

    # rtsp: walk candidate paths (sequential; stop on rejected credentials)
    paths = candidate_paths(req.brand or "auto", req.channel or 1, None, req.path)
    tried: List[str] = []
    live: List[str] = []
    brand_guess: Optional[str] = None
    user_path_mode = bool(req.path and req.path.strip())
    for path in paths:
        if time.monotonic() - started > settings.PROBE_TIMEOUT:
            break
        tried.append(path)
        try:
            out = describe_fn(host.strip("[]"), int(port), path, req.username, req.password, DESCRIBE_TIMEOUT)
        except (RtspError, OSError) as exc:
            return _fail(STAGE_RTSP, "The port answers but does not behave like an RTSP camera ({}).".format(
                redact_url(str(exc))), "Check the port number.", tried)
        brand_guess = brand_guess or brand_from_server_header(out.server)
        if out.needs_auth:
            return _fail(STAGE_AUTH, "This camera requires a username and password.",
                         "Enter the camera's login (the one you set in its app or web page).", tried)
        if out.credentials_rejected:
            return _fail(STAGE_AUTH, "The camera rejected the username or password.",
                         "Check them in the camera's own app. Repeated failures can lock the account for a while.",
                         tried)
        if out.status == 200:
            live.append(path)
            if not user_path_mode:
                break   # first live main path is enough; do not open more sessions than needed

    if not live:
        return _fail(STAGE_PATH, "The camera answered and the login worked, but no known stream path opened.",
                     "Open the Advanced option and enter the stream path from the camera's manual or app.", tried)

    # decode: one candidate at a time; largest picture wins
    best: Optional[Tuple[str, int, int]] = None
    for path in live[:MAX_DECODE_CANDIDATES]:
        url_full = build_stream_url("rtsp", host, int(port), req.username, req.password, path)
        size = frame_reader(url_full, FRAME_TIMEOUT)
        if size and (best is None or size[0] * size[1] > best[1] * best[2]):
            best = (path, size[0], size[1])
    if best is None:
        return _fail(STAGE_DECODE, "The stream opens but no video arrives.",
                     "The camera may use a codec this PC cannot decode, or the connection is too slow.", tried)

    chosen, width, height = best
    original = normalize_path(req.path) if user_path_mode else None
    upgraded = bool(original and chosen != original)
    hint = ""
    if user_path_mode and original and chosen == original and len(live) == 1 and len(paths) > 1:
        hint = "This looks like a low-resolution stream and no higher-resolution one was found."
    return ProbeResult(True, STAGE_OK, "Connected: {}x{} stream.".format(width, height), hint,
                       build_stream_url("rtsp", host, int(port), None, None, chosen),
                       width, height, upgraded, brand_guess, tried)
```

Notes for the implementer: in `test_user_sub_path_kept_when_main_missing` the candidate list is `[main, original]` (2 paths) with only the original live → `hint` contains "low-resolution" (test asserts `"low"`). `test_http_camera...` — an HTTP probe only requires the TCP connect.

- [ ] **Step 4: Run** — `venv\Scripts\python.exe -m unittest tests.test_camera_probe -v` → all OK. `test_dns_failure` needs no network (`.invalid` never resolves; if the sandbox resolver hijacks it, report rather than weaken).
- [ ] **Step 5: Commit** — `git add backend/app/services/camera_probe.py backend/tests/test_camera_probe.py && git commit -m "feat(devices): add staged camera probe with per-stage diagnostics and HD stream selection"`

---

### Task 7: Model columns, Alembic revision, repository

**Files:** Modify `backend/app/models/device.py`, `backend/app/repositories/device_repository.py`. Create `backend/alembic/versions/b3f9c2a17d54_add_camera_credentials_and_resolution.py`.

**Interfaces:** Produces `Camera.username`, `Camera.password_enc`, `Camera.width`, `Camera.height`; `DeviceRepository.create_camera(..., username=None, password_enc=None, width=None, height=None)`; `DeviceRepository.update_camera_status(camera_id, status)`.

- [ ] **Step 1:** In `backend/app/models/device.py`, in `class Camera` directly after the `kvs_error` column, add (check that `Text` and `Integer` are imported at the top of the file; add `Text` to the `sqlalchemy` import if missing):

```python
    # Credentials are stored separately from the clean stream_url; the password is
    # Fernet-encrypted (app/services/camera_credentials.py) and never returned by the API.
    username     = Column(String(100), nullable=True)
    password_enc = Column(Text,        nullable=True)
    width        = Column(Integer,     nullable=True)   # verified main-stream resolution
    height       = Column(Integer,     nullable=True)
```

- [ ] **Step 2:** In `device_repository.py`, replace the `create_camera` method with:

```python
    def create_camera(
        self,
        *,
        display_name: str,
        stream_url: str,
        protocol: str,
        zone_id: Optional[int],
        username: Optional[str] = None,
        password_enc: Optional[str] = None,
        width: Optional[int] = None,
        height: Optional[int] = None,
    ) -> Camera:
        camera = Camera(
            display_name=display_name,
            stream_url=stream_url,
            protocol=protocol,
            zone_id=zone_id,
            username=username,
            password_enc=password_enc,
            width=width,
            height=height,
        )
        self.db.add(camera)
        self.db.commit()
        self.db.refresh(camera)
        return camera

    def update_camera_status(self, camera_id: str, status: str) -> None:
        camera = self.get_camera(camera_id)
        if camera is None or camera.status == status:
            return
        camera.status = status
        self.db.commit()
```

- [ ] **Step 3:** Create the Alembic revision `backend/alembic/versions/b3f9c2a17d54_add_camera_credentials_and_resolution.py`:

```python
"""add camera credentials and resolution columns

Revision ID: b3f9c2a17d54
Revises: a848f40c29bb
Create Date: 2026-09-24

Adds cameras.username / password_enc / width / height, then moves any credentials
embedded in an existing stream_url into the new columns (password encrypted with
app/services/camera_credentials.py) and rewrites stream_url without them.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b3f9c2a17d54'
down_revision: Union[str, Sequence[str], None] = 'a848f40c29bb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('cameras', sa.Column('username', sa.String(length=100), nullable=True))
    op.add_column('cameras', sa.Column('password_enc', sa.Text(), nullable=True))
    op.add_column('cameras', sa.Column('width', sa.Integer(), nullable=True))
    op.add_column('cameras', sa.Column('height', sa.Integer(), nullable=True))

    from app.services.camera_credentials import encrypt, split_legacy_credentials

    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, stream_url FROM cameras WHERE stream_url LIKE '%@%'")).fetchall()
    for cam_id, url in rows:
        clean, username, password = split_legacy_credentials(url)
        if username is None:
            continue
        bind.execute(
            sa.text("UPDATE cameras SET stream_url=:u, username=:n, password_enc=:p WHERE id=:i"),
            {"u": clean, "n": username, "p": encrypt(password) if password else None, "i": cam_id},
        )


def downgrade() -> None:
    with op.batch_alter_table('cameras') as batch:
        batch.drop_column('height')
        batch.drop_column('width')
        batch.drop_column('password_enc')
        batch.drop_column('username')
```

- [ ] **Step 4: Verify (does NOT touch the real database)** — (a) `cd backend && venv\Scripts\python.exe -c "from app.models.device import Camera; print([c.name for c in Camera.__table__.columns][-4:])"` prints the four new names. (b) `venv\Scripts\python.exe -m alembic heads` prints exactly one head: `b3f9c2a17d54 (head)`. (c) `venv\Scripts\python.exe -m alembic upgrade a848f40c29bb:b3f9c2a17d54 --sql` prints `ALTER TABLE cameras ADD COLUMN username …` (offline SQL mode; `--sql` never connects). If the offline run errors on the data step (it executes SELECT/UPDATE against a live bind), report the exact error and stop — do NOT run any `alembic upgrade` without `--sql`.
- [ ] **Step 5: Commit** — `git add backend/app/models/device.py backend/app/repositories/device_repository.py backend/alembic/versions/b3f9c2a17d54_add_camera_credentials_and_resolution.py && git commit -m "feat(devices): add credential/resolution columns, migration (unapplied) and repository support"`

---

### Task 8: Schemas + API (probe endpoint, structured create, masked responses)

**Files:** Modify `backend/app/schemas/device.py`, `backend/app/api/v1/devices.py`. Create `backend/tests/support.py`, `backend/tests/test_devices_api.py`.

**Interfaces:** Consumes Tasks 2–7. Produces `POST /api/v1/devices/cameras/probe`; structured `POST /api/v1/devices/cameras`; `CameraResponse` with `has_credentials`, `width`, `height` and a credential-free `stream_url`; `delete_camera` stops the pipeline; `stream_proxy` accepts `?w=`.

- [ ] **Step 1: Replace `backend/app/schemas/device.py`** entirely with:

```python
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator, model_validator

from app.services.rtsp_url import parse_stream_url


class ProbeRequestSchema(BaseModel):
    protocol: str = "rtsp"
    stream_url: Optional[str] = None      # legacy / "paste full URL"
    host: Optional[str] = None
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    brand: str = "auto"
    path: Optional[str] = None
    channel: int = 1

    @field_validator("protocol")
    @classmethod
    def valid_protocol(cls, v: str) -> str:
        v = (v or "rtsp").strip().lower()
        if v == "https":
            v = "http"
        if v not in ("rtsp", "http"):
            raise ValueError("Protocol must be rtsp or http")
        return v

    @model_validator(mode="after")
    def merge_url_into_fields(self):
        """A pasted full URL fills any field the user did not set explicitly."""
        if self.stream_url and self.stream_url.strip():
            try:
                p = parse_stream_url(self.stream_url, default_scheme=self.protocol)
            except ValueError as exc:
                raise ValueError("Stream URL is not valid: {}".format(exc))
            if p.scheme not in ("rtsp", "http", "https"):
                raise ValueError("Stream URL must start with rtsp://, http://, or https://")
            self.protocol = "rtsp" if p.scheme == "rtsp" else "http"
            self.host = self.host or p.host
            self.port = self.port or p.port
            self.username = self.username or p.username
            self.password = self.password or p.password
            if not (self.path and self.path.strip()):
                self.path = p.path
        if not (self.host and self.host.strip()):
            raise ValueError("Enter the camera's IP address / host (or a full stream URL)")
        return self


class CameraCreate(ProbeRequestSchema):
    display_name: str
    purok_name: str

    @field_validator("display_name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Camera name cannot be empty")
        return v

    @field_validator("purok_name")
    @classmethod
    def purok_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Purok name cannot be empty")
        return v


class CameraResponse(BaseModel):
    id: str
    display_name: str
    stream_url: str                        # clean URL — never contains credentials
    protocol: str
    zone_name: str
    status: str
    created_at: datetime
    has_credentials: bool = False
    width: Optional[int] = None
    height: Optional[int] = None
    kvs_status: Optional[str] = None       # created | exists | failed | skipped
    kvs_channel_arn: Optional[str] = None

    model_config = {"from_attributes": True}


class ZoneResponse(BaseModel):
    id: int
    name: str
    camera_count: int

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Rewrite the API** — in `backend/app/api/v1/devices.py`:

(a) Replace the import block at the top with:

```python
import asyncio
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.repositories.device_repository import DeviceRepository
from app.schemas.device import CameraCreate, CameraResponse, ProbeRequestSchema, ZoneResponse
from app.services import kvs_service
from app.services.camera_credentials import CredentialError, camera_stream_url, encrypt
from app.services.camera_probe import ProbeRequest, ProbeResult, probe_camera
from app.services.detection.detection_manager import detection_manager
from app.services.rtsp_url import build_stream_url, strip_credentials

router = APIRouter(prefix="/devices", tags=["devices"])


def _probe_request(p: ProbeRequestSchema) -> ProbeRequest:
    return ProbeRequest(protocol=p.protocol, host=p.host or "", port=p.port, username=p.username,
                        password=p.password, brand=p.brand, path=p.path, channel=p.channel)


def _to_response(camera, zone_name: Optional[str] = None, kvs_status=None, kvs_arn=None) -> CameraResponse:
    return CameraResponse(
        id=camera.id,
        display_name=camera.display_name,
        stream_url=strip_credentials(camera.stream_url),
        protocol=camera.protocol,
        zone_name=zone_name if zone_name is not None else (camera.zone.name if camera.zone else "Unknown"),
        status=camera.status,
        created_at=camera.created_at,
        has_credentials=bool(getattr(camera, "username", None)),
        width=getattr(camera, "width", None),
        height=getattr(camera, "height", None),
        kvs_status=kvs_status if kvs_status is not None else camera.kvs_status,
        kvs_channel_arn=kvs_arn if kvs_arn is not None else camera.kvs_channel_arn,
    )
```

(b) Replace `list_cameras` body with `return [_to_response(c) for c in DeviceRepository(db).list_cameras()]`.

(c) Insert the probe endpoint (before `add_camera`):

```python
@router.post("/cameras/probe")
def probe(payload: ProbeRequestSchema):
    """Test a camera without saving it. Always HTTP 200; `ok`/`stage`/`message`/`hint` say what happened."""
    return probe_camera(_probe_request(payload)).to_dict()
```

(d) Replace `add_camera` with:

```python
@router.post("/cameras", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def add_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    # 1. Verify against the real camera (server-side: the browser can never skip this)
    if settings.DEV_MODE:
        result = ProbeResult(
            ok=True, stage="ok", message="DEV_MODE — probe skipped",
            url_clean=build_stream_url(payload.protocol, payload.host, payload.port, None, None, payload.path or "/"),
        )
    else:
        result = probe_camera(_probe_request(payload))
    if not result.ok:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"stage": result.stage, "message": result.message, "hint": result.hint},
        )

    # 2. Resolve / create zone
    repo = DeviceRepository(db)
    zone = repo.get_or_create_zone(payload.purok_name)

    # 3. Persist: clean URL + separately-stored, encrypted credentials
    camera = repo.create_camera(
        display_name=payload.display_name,
        stream_url=result.url_clean,
        protocol=payload.protocol,
        zone_id=zone.id,
        username=payload.username or None,
        password_enc=encrypt(payload.password) if (payload.username and payload.password) else None,
        width=result.width,
        height=result.height,
    )

    # 4. Provision its KVS signaling channel (best-effort; never fails camera creation)
    kvs_result = kvs_service.ensure_signaling_channel(camera.id)
    repo.set_kvs_info(camera.id, status=kvs_result.status, arn=kvs_result.arn, error=kvs_result.error)

    # 5. Start streaming/detection right away (always-on)
    try:
        detection_manager.start(camera.id, camera_stream_url(camera), zone_name=zone.name)
    except CredentialError:
        pass  # surfaced as offline by the stream layer; creation itself succeeded

    return _to_response(camera, zone_name=zone.name, kvs_status=kvs_result.status, kvs_arn=kvs_result.arn)
```

(e) In `get_camera` replace the manual `CameraResponse(...)` return with `return _to_response(camera)`.

(f) In `delete_camera`, add `detection_manager.stop(camera_id)` immediately before `deleted = repo.delete_camera(camera_id)`.

(g) In `stream_proxy`: change the signature to `async def stream_proxy(camera_id: str, w: Optional[int] = Query(None, ge=160, le=7680), db: Session = Depends(get_db)):`, and replace the lines that start the pipeline/subscribe with:

```python
    zone_name = camera.zone.name if camera.zone else ""
    try:
        url = camera_stream_url(camera)
    except CredentialError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    detection_manager.start(camera_id, url, zone_name=zone_name)
    q = detection_manager.subscribe_frames(camera_id, w)
```

(`subscribe_frames(camera_id, width)` is added in Task 10; until then this task's code and tests use a stub manager — see the test support file.)

(h) `device_service.py` is no longer imported here — leave the file in place.

- [ ] **Step 3: Test support** `backend/tests/support.py`:

```python
"""Build a minimal FastAPI app around the devices router with a temp SQLite DB and stubbed pipeline."""
import sys
import types
from unittest import mock

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool


class StubManager:
    def __init__(self):
        self.started, self.stopped, self.subscribed = [], [], []

    def start(self, camera_id, url, zone_name=""):
        self.started.append((camera_id, url, zone_name))

    def stop(self, camera_id):
        self.stopped.append(camera_id)

    def subscribe_frames(self, camera_id, width=None):
        import asyncio
        self.subscribed.append((camera_id, width))
        return asyncio.Queue()

    def unsubscribe_frames(self, camera_id, q):
        pass


def build_client():
    """Returns (client, manager, SessionFactory). Stubs the heavy detection_manager module."""
    manager = StubManager()
    stub_mod = types.ModuleType("app.services.detection.detection_manager")
    stub_mod.detection_manager = manager
    sys.modules["app.services.detection.detection_manager"] = stub_mod
    for name in ("app.api.v1.devices",):
        sys.modules.pop(name, None)

    from app.api.v1 import devices as devices_module
    from app.db.session import Base, get_db
    import app.models.device  # noqa: F401  (register tables)

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app = FastAPI()
    app.include_router(devices_module.router, prefix="/api/v1")
    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app), manager, Session, devices_module
```

If importing `app.api.v1.devices` fails because `app/api/v1/__init__.py` pulls in other routers, import the router module directly with `importlib` as `from app.api.v1 import devices` (Python imports the package `__init__` first; if that is too heavy, stub the extra routers the same way — report exactly what you had to stub).

- [ ] **Step 4: Write the failing test** `backend/tests/test_devices_api.py`:

```python
import json
import unittest
from unittest import mock

from cryptography.fernet import Fernet

from app.services import camera_credentials as cc
from app.services.camera_probe import ProbeResult
from tests.support import build_client


def ok_result(url="rtsp://10.0.0.5:554/Streaming/Channels/101", w=1920, h=1080):
    return ProbeResult(True, "ok", "Connected", url_clean=url, width=w, height=h)


class DevicesApiTests(unittest.TestCase):
    def setUp(self):
        self.client, self.manager, self.Session, self.mod = build_client()
        self.key = Fernet.generate_key()
        self.p_key = mock.patch.object(cc.settings, "CAMERA_SECRET_KEY", self.key.decode())
        self.p_key.start()
        self.p_kvs = mock.patch.object(
            self.mod.kvs_service, "ensure_signaling_channel",
            return_value=mock.Mock(status="skipped", arn=None, error=None))
        self.p_kvs.start()

    def tearDown(self):
        self.p_key.stop()
        self.p_kvs.stop()

    def _create(self, **extra):
        body = dict(display_name="Gate", purok_name="Purok 1", protocol="rtsp", host="10.0.0.5",
                    username="admin", password="p@ss:w/rd", brand="auto")
        body.update(extra)
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result()):
            return self.client.post("/api/v1/devices/cameras", json=body)

    def test_create_stores_clean_url_and_encrypted_password_and_never_returns_password(self):
        r = self._create()
        self.assertEqual(r.status_code, 201, r.text)
        data = r.json()
        self.assertEqual(data["stream_url"], "rtsp://10.0.0.5:554/Streaming/Channels/101")
        self.assertTrue(data["has_credentials"])
        self.assertEqual((data["width"], data["height"]), (1920, 1080))
        self.assertNotIn("p@ss", r.text)
        self.assertNotIn("password", data)
        db = self.Session()
        try:
            from app.models.device import Camera
            cam = db.query(Camera).first()
            self.assertEqual(cam.username, "admin")
            self.assertNotIn("p@ss", cam.password_enc)
            self.assertEqual(cc.decrypt(cam.password_enc, self.key), "p@ss:w/rd")
            self.assertNotIn("admin", cam.stream_url)
        finally:
            db.close()

    def test_create_starts_pipeline_with_authenticated_url(self):
        self._create()
        self.assertEqual(len(self.manager.started), 1)
        self.assertIn("admin:p%40ss%3Aw%2Frd@10.0.0.5:554", self.manager.started[0][1])

    def test_list_and_get_never_leak_credentials(self):
        cam_id = self._create().json()["id"]
        listed = self.client.get("/api/v1/devices/cameras")
        single = self.client.get("/api/v1/devices/cameras/{}".format(cam_id))
        for resp in (listed, single):
            self.assertEqual(resp.status_code, 200)
            self.assertNotIn("p@ss", resp.text)
            self.assertNotIn("admin:", resp.text)

    def test_probe_failure_returns_422_with_stage(self):
        bad = ProbeResult(False, "auth", "The camera rejected the username or password.", "Check them.")
        with mock.patch.object(self.mod, "probe_camera", return_value=bad):
            r = self.client.post("/api/v1/devices/cameras", json=dict(
                display_name="x", purok_name="P", host="10.0.0.9", username="a", password="b"))
        self.assertEqual(r.status_code, 422)
        self.assertEqual(r.json()["detail"]["stage"], "auth")

    def test_legacy_full_url_is_split(self):
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result("rtsp://10.0.0.9:554/live")) as probe:
            r = self.client.post("/api/v1/devices/cameras", json=dict(
                display_name="Old", purok_name="P", stream_url="rtsp://viewer:pa@ss@10.0.0.9/live"))
        self.assertEqual(r.status_code, 201, r.text)
        req = probe.call_args[0][0]
        self.assertEqual((req.host, req.username, req.password, req.path), ("10.0.0.9", "viewer", "pa@ss", "/live"))
        self.assertNotIn("pa@ss", r.text)

    def test_missing_host_is_422(self):
        r = self.client.post("/api/v1/devices/cameras", json=dict(display_name="x", purok_name="P"))
        self.assertEqual(r.status_code, 422)

    def test_probe_endpoint_returns_200_with_result(self):
        with mock.patch.object(self.mod, "probe_camera", return_value=ok_result()):
            r = self.client.post("/api/v1/devices/cameras/probe", json=dict(host="10.0.0.5", username="a", password="b"))
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["ok"])
        self.assertNotIn('"b"', json.dumps(r.json()))

    def test_delete_stops_pipeline(self):
        cam_id = self._create().json()["id"]
        with mock.patch.object(self.mod.kvs_service, "delete_signaling_channel"):
            r = self.client.delete("/api/v1/devices/cameras/{}".format(cam_id))
        self.assertEqual(r.status_code, 204)
        self.assertIn(cam_id, self.manager.stopped)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 5: Run** — `venv\Scripts\python.exe -m unittest tests.test_devices_api -v` → after the API edits all pass. (Fix the source, not the assertions; the stub-import approach in `support.py` may need adjusting to the real package layout — allowed, report what changed.)
- [ ] **Step 6: Also confirm nothing else still passes plaintext** — `git grep -n "stream_url" -- backend/app | grep -v "strip_credentials\|camera_stream_url"` and read each hit: any place that logs/returns `camera.stream_url` raw is a bug (main.py's WebSocket handler is fixed in Task 10; list any others in the report).
- [ ] **Step 7: Commit** — `git add backend/app/schemas/device.py backend/app/api/v1/devices.py backend/tests/support.py backend/tests/test_devices_api.py && git commit -m "feat(devices): structured add-camera, probe endpoint, credential-free responses, stop pipeline on delete"`

---

### Task 9: HD frame utilities and JPEG-compressed clip buffer

**Files:** Create `backend/app/services/detection/frame_utils.py`, `backend/tests/test_frame_utils.py`, `backend/tests/test_frame_buffer.py`. Modify `backend/app/services/detection/frame_buffer.py`.

**Interfaces:** Produces `cap_width(frame, max_width)`, `ai_copy(frame, width=640)`, `encode_jpeg(frame, quality)`, `group_by_width(subs, max_width)`, `should_run_ai(now, last, max_fps)`; `FrameBuffer` now stores JPEG bytes.

- [ ] **Step 1: Write `backend/tests/test_frame_utils.py`:**

```python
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
```

- [ ] **Step 2: Write `backend/app/services/detection/frame_utils.py`:**

```python
"""Pure frame helpers: HD cap, AI-sized copy, JPEG encode, preview-width grouping, AI rate gate."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import cv2
import numpy as np

MIN_PREVIEW_WIDTH = 160


def cap_width(frame: np.ndarray, max_width: Optional[int]) -> np.ndarray:
    """Downscale (aspect preserved) only when wider than max_width; otherwise return the same array."""
    if not max_width:
        return frame
    h, w = frame.shape[:2]
    if w <= max_width:
        return frame
    scale = max_width / float(w)
    return cv2.resize(frame, (int(max_width), max(1, int(round(h * scale)))), interpolation=cv2.INTER_AREA)


def ai_copy(frame: np.ndarray, width: int = 640) -> np.ndarray:
    return cap_width(frame, width)


def encode_jpeg(frame: np.ndarray, quality: int) -> Optional[bytes]:
    ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, int(quality)])
    return buf.tobytes() if ok else None


def group_by_width(subs: Dict[Any, Optional[int]], max_width: int) -> Dict[int, List[Any]]:
    """Group preview subscribers by the width they asked for (None = full HD cap), so each
    distinct width is encoded once. Widths are clamped to [MIN_PREVIEW_WIDTH, max_width]."""
    groups: Dict[int, List[Any]] = {}
    for sub, width in subs.items():
        w = max_width if not width else max(MIN_PREVIEW_WIDTH, min(int(width), max_width))
        groups.setdefault(w, []).append(sub)
    return groups


def should_run_ai(now: float, last: float, max_fps: float) -> bool:
    if max_fps <= 0:
        return True
    return (now - last) >= (1.0 / max_fps) - 1e-6
```

- [ ] **Step 3: Write `backend/tests/test_frame_buffer.py`:**

```python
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
```

- [ ] **Step 4: Run to confirm failure** — `tests.test_frame_utils` passes only after Step 2; `tests.test_frame_buffer` fails (frames are stored raw).
- [ ] **Step 5: Modify `frame_buffer.py`** — add near the top constants (after `CLIP_DIR = ...`): `BUFFER_JPEG_QUALITY = 85`. Replace the `feed` method with:

```python
    def feed(self, camera_id: str, frame: np.ndarray) -> None:
        ok, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, BUFFER_JPEG_QUALITY])
        if not ok:
            return
        now = time.monotonic()
        if camera_id not in self._buffers:
            self._buffers[camera_id] = deque()
        buf = self._buffers[camera_id]
        buf.append((now, jpeg.tobytes()))
        cutoff = now - self._buffer_seconds
        while buf and buf[0][0] < cutoff:
            buf.popleft()
```

and in `save_clip` replace

```python
        now    = time.monotonic()
        cutoff = now - pre_seconds
        frames = [f for t, f in buf if t >= cutoff]
        if not frames:
            return None
```

with

```python
        now    = time.monotonic()
        cutoff = now - pre_seconds
        items  = [b for t, b in list(buf) if t >= cutoff]     # snapshot: the worker keeps appending
        frames = [cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR) for b in items]
        frames = [f for f in frames if f is not None]
        if not frames:
            return None
```

Update the class docstring line "Keeps the last N seconds of frames" to mention "JPEG-compressed".
- [ ] **Step 6: Run** — `venv\Scripts\python.exe -m unittest tests.test_frame_utils tests.test_frame_buffer -v` → OK (mp4v writer is available in the OpenCV wheel; if `save_clip` returns None because the writer cannot open, report it — do not skip the test).
- [ ] **Step 7: Commit** — `git add backend/app/services/detection/frame_utils.py backend/app/services/detection/frame_buffer.py backend/tests/test_frame_utils.py backend/tests/test_frame_buffer.py && git commit -m "feat(streaming): add HD frame utilities and store the clip buffer JPEG-compressed"`

---

### Task 10: HD in the stream reader and detection manager, per-width preview, HD snapshots, status

**Files:** Modify `backend/app/services/detection/stream_handler.py`, `backend/app/services/detection/detection_manager.py`, `backend/app/main.py` (WebSocket handler only).

**Interfaces:** Consumes Task 9 (`cap_width`, `ai_copy`, `encode_jpeg`, `group_by_width`, `should_run_ai`), Task 2 (`redact_url`), Task 5 (`camera_stream_url`), Task 7 (`update_camera_status`). Produces `StreamHandler(on_status=…)`, `DetectionManager.subscribe_frames(camera_id, width=None)`.

- [ ] **Step 1: `stream_handler.py`**
  - Change `from typing import Callable` → `from typing import Callable, Optional`; add `from app.core.config import settings` and `from .frame_utils import cap_width`.
  - In `__init__`, add parameter `on_status: Optional[Callable[[bool], None]] = None,` after `reconnect_delay`, set `self.on_status = on_status` and `self._last_online: Optional[bool] = None`.
  - Add method:

```python
    def _report(self, online: bool) -> None:
        if self.on_status is None or self._last_online is online:
            return
        self._last_online = online
        try:
            self.on_status(online)
        except Exception:  # noqa: BLE001
            pass
```

  - In `_loop`: directly after `rtsp_retry_delay = 20.0  # reset on success` add `self._report(True)`. Directly before `print(f"[stream/{self.camera_id}] RTSP open failed, retrying in {rtsp_retry_delay:.0f}s")` add `self._report(False)`.
  - Replace in `_drain_cap` the block

```python
            h, w = frame.shape[:2]
            if w > 640:
                scale = 640 / w
                frame = cv2.resize(frame, (640, int(h * scale)), interpolation=cv2.INTER_AREA)
            self._emit(frame)
```

  with

```python
            self._emit(cap_width(frame, settings.STREAM_MAX_WIDTH))   # HD frame; the AI copy is made downstream
```

  - In `_drain_snapshot` replace `self._emit(frame)` (the one after a successful `imdecode`) with `self._emit(cap_width(frame, settings.STREAM_MAX_WIDTH))`.
  - Update the module docstring's first line to mention "HD frames".
- [ ] **Step 2: `detection_manager.py`**
  - Imports: add `import time`; add `from typing import Any, Dict` (extend the existing `Optional` import); `from app.services.rtsp_url import redact_url`; `from .frame_utils import ai_copy, cap_width, encode_jpeg, group_by_width, should_run_ai`; add module constant `PREVIEW_JPEG_QUALITY = 82`.
  - `self._frame_subscribers` annotation/initialisation: `self._frame_subscribers: Dict[str, Dict[asyncio.Queue, Optional[int]]] = {}`.
  - Replace `subscribe_frames` and `unsubscribe_frames` with:

```python
    def subscribe_frames(self, camera_id: str, width: Optional[int] = None) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=5)
        with self._lock:
            self._frame_subscribers.setdefault(camera_id, {})[q] = width
        return q

    def unsubscribe_frames(self, camera_id: str, q: asyncio.Queue) -> None:
        with self._lock:
            subs = self._frame_subscribers.get(camera_id)
            if subs:
                subs.pop(q, None)
```

  - In `start`, add to the `StreamHandler(...)` call `on_status=lambda online, cid=camera_id: self._on_status(cid, online),` and change the print to `print(f"[detection] started pipeline for {camera_id} -> {redact_url(stream_url)}")`.
  - Add the methods (place before `_put_frame`):

```python
    def _on_status(self, camera_id: str, online: bool) -> None:
        def _persist() -> None:
            from app.db.session import SessionLocal  # noqa: PLC0415
            from app.repositories.device_repository import DeviceRepository  # noqa: PLC0415
            db = SessionLocal()
            try:
                DeviceRepository(db).update_camera_status(camera_id, "online" if online else "offline")
            except Exception:  # noqa: BLE001
                db.rollback()
            finally:
                db.close()
        threading.Thread(target=_persist, daemon=True, name=f"status-{camera_id}").start()

    def _broadcast_preview(self, camera_id: str, hd_frame: np.ndarray) -> None:
        """MJPEG preview: one JPEG per distinct requested width, shared by that width's viewers."""
        if not (self._loop and not self._loop.is_closed()):
            return
        with self._lock:
            subs = dict(self._frame_subscribers.get(camera_id, {}))
        if not subs:
            return
        for width, queues in group_by_width(subs, settings.STREAM_MAX_WIDTH).items():
            jpeg = encode_jpeg(cap_width(hd_frame, width), PREVIEW_JPEG_QUALITY)
            if jpeg:
                asyncio.run_coroutine_threadsafe(self._broadcast_frame(queues, jpeg), self._loop)
```

  - `_detection_worker`: add `last_ai = 0.0` as the first line of the function body (before `while True:`), and replace

```python
            try:
                frame_buffer.feed(camera_id, frame)   # keep rolling clip buffer warm
                self._process(camera_id, frame)
            except Exception as exc:  # noqa: BLE001
```

  with

```python
            try:
                frame_buffer.feed(camera_id, frame)           # HD, JPEG-compressed rolling clip buffer
                self._broadcast_preview(camera_id, frame)     # HD / tile MJPEG preview
                now = time.monotonic()
                if should_run_ai(now, last_ai, settings.AI_MAX_FPS):
                    last_ai = now
                    self._process(camera_id, ai_copy(frame), frame)   # AI sees a 640px copy
            except Exception as exc:  # noqa: BLE001
```

  - `_process`: change the signature to `def _process(self, camera_id: str, frame: np.ndarray, hd_frame: np.ndarray) -> None:`; DELETE the whole preview-broadcast block (from the comment `# Broadcast JPEG preview to any MJPEG proxy subscribers` through the `asyncio.run_coroutine_threadsafe(self._broadcast_frame(frame_subs, jpeg.tobytes()), self._loop)` statement) leaving `raw = self._detector.detect(frame)` in place; and in the `self._logger.log_accident` thread args change `frame.copy(), w, h,` to `hd_frame.copy(), w, h,` (the snapshot is HD; `w, h` stay the AI-frame size so stored bboxes remain consistent).
- [ ] **Step 3: `main.py`** — in the `detection_ws` handler replace `stream_url = cam.stream_url` with `stream_url = camera_stream_url(cam)` and add `from app.services.camera_credentials import camera_stream_url` to the imports.
- [ ] **Step 4: Tests already cover the pure parts.** Run the whole backend suite: `venv\Scripts\python.exe -m unittest discover -s tests -t . -v` → all OK. Then compile-check: `venv\Scripts\python.exe -m py_compile app/main.py app/services/detection/stream_handler.py app/services/detection/detection_manager.py` (no output). Then a headless import smoke test: `venv\Scripts\python.exe -c "import app.services.detection.detection_manager as m; print(hasattr(m.detection_manager,'subscribe_frames'))"` → `True` (this instantiates the detector object; if the model download is attempted and fails offline, report the exact error).
- [ ] **Step 5: Static checks** — `git grep -n "resize(frame, (640" backend/app` → no hits; `git grep -n "stream_url" backend/app/services/detection` shows no print of a raw credentialed URL.
- [ ] **Step 6: Commit** — `git add backend/app/services/detection/stream_handler.py backend/app/services/detection/detection_manager.py backend/app/main.py && git commit -m "feat(streaming): HD end to end with a 640px AI copy, per-width preview, HD snapshots and camera status"`

---

### Task 11: Always-on — start every saved camera at boot

**Files:** Modify `backend/app/main.py`.

- [ ] **Step 1:** In `main.py` add to imports `from app.services.camera_credentials import CredentialError, camera_stream_url` (merge with the Task 10 import) and, above `_startup`, add:

```python
def _start_saved_cameras() -> None:
    """Start the reader + detection pipeline for every saved camera so detection never depends on
    someone having a page open. A camera with an unreadable password is skipped and marked offline."""
    db = SessionLocal()
    try:
        for cam in db.query(Camera).all():
            zone = cam.zone.name if cam.zone else ""
            try:
                detection_manager.start(cam.id, camera_stream_url(cam), zone_name=zone)
            except CredentialError as exc:
                print(f"[startup] {cam.id}: {exc}")
                cam.status = "offline"
                db.commit()
            except Exception as exc:  # noqa: BLE001
                print(f"[startup] {cam.id}: could not start ({type(exc).__name__})")
    finally:
        db.close()
```

and in `_startup`, after `online_learner.start()`, add `await loop.run_in_executor(None, _start_saved_cameras)`.
- [ ] **Step 2: Verify** — `venv\Scripts\python.exe -m py_compile app/main.py` (no output). Do NOT start the server. Static check: `git grep -n "_start_saved_cameras" backend/app/main.py` shows the definition and the call.
- [ ] **Step 3: Commit** — `git add backend/app/main.py && git commit -m "feat(streaming): start every saved camera at backend boot"`

---

### Task 12: Probe command-line tool

**Files:** Create `backend/scripts/probe_camera.py`.

- [ ] **Step 1: Write the tool:**

```python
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
```

- [ ] **Step 2: Verify** — `cd backend && venv\Scripts\python.exe scripts\probe_camera.py --host no-such-host.invalid` → prints `FAIL  [dns] …` and exit code 1 (`echo %ERRORLEVEL%` in cmd / `$LASTEXITCODE`). `venv\Scripts\python.exe scripts\probe_camera.py --help` exits 0.
- [ ] **Step 3: Commit** — `git add backend/scripts/probe_camera.py && git commit -m "feat(devices): add probe_camera.py to test real cameras from the command line"`

---

### Task 13: Frontend — types, API, URL parser, Add Device form, HD tile widths

**Files:** Modify `frontend/src/types/device.ts`, `frontend/src/api/devices.ts`, `frontend/src/components/modals/AddDeviceModal.tsx`, `frontend/src/pages/dashboard/components/CCTVCard.tsx`, `frontend/src/pages/monitoring/MonitoringPage.tsx`. Create `frontend/src/lib/streamUrl.ts`.

**Interfaces:** Produces `parseStreamUrl(url)`; `probeCamera(payload)`; `getCameraStreamUrl(cameraId, width?)`; `TILE_PREVIEW_WIDTH`; types `ProbeRequestPayload`, `ProbeResult`.

- [ ] **Step 1: `frontend/src/types/device.ts`** — replace the whole file with:

```ts
export interface ApiCamera {
  id:              string
  display_name:    string
  stream_url:      string          // clean URL, never contains credentials
  protocol:        'rtsp' | 'http'
  zone_id:         number
  zone_name:       string
  status:          string
  created_at:      string
  has_credentials?: boolean
  width?:          number | null
  height?:         number | null
  kvs_status?:     string | null
}

export interface ApiZone {
  id:           number
  name:         string
  camera_count: number
}

export interface ProbeRequestPayload {
  protocol?:   'rtsp' | 'http'
  stream_url?: string
  host?:       string
  port?:       number
  username?:   string
  password?:   string
  brand?:      string
  path?:       string
  channel?:    number
}

export interface AddCameraPayload extends ProbeRequestPayload {
  display_name: string
  purok_name:   string
}

export interface ProbeResult {
  ok:                boolean
  stage:             string
  message:           string
  hint:              string
  url_clean:         string | null
  width:             number | null
  height:            number | null
  upgraded_from_sub: boolean
  brand_guess:       string | null
  tried:             string[]
}

export interface AddCameraResponse extends ApiCamera {}
```

- [ ] **Step 2: `frontend/src/api/devices.ts`** — replace the whole file with:

```ts
import type {
  ApiCamera, ApiZone, AddCameraPayload, AddCameraResponse, ProbeRequestPayload, ProbeResult,
} from '../types/device'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

/** Width of dashboard/grid tile previews (the detail view asks for full HD by omitting the width). */
export const TILE_PREVIEW_WIDTH = 960

/**
 * Browser-preview MJPEG URL — shares the detection pipeline's single camera connection.
 * Omit `width` for the full-resolution (HD) preview; pass TILE_PREVIEW_WIDTH for grid tiles.
 */
export const getCameraStreamUrl = (cameraId: string, width?: number) =>
  `${BASE}/api/v1/devices/cameras/${cameraId}/proxy${width ? `?w=${width}` : ''}`

const errorMessage = (body: unknown, status: number): string => {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string }
    return (first.msg ?? '').replace(/^Value error, /, '') || `HTTP ${status}`
  }
  if (detail && typeof detail === 'object') {
    const d = detail as { message?: string; hint?: string }
    const text = [d.message, d.hint].filter(Boolean).join(' ')
    if (text) return text
  }
  return `HTTP ${status}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(errorMessage(body, res.status))
  }
  return res.json() as Promise<T>
}

export const fetchZones = () =>
  request<ApiZone[]>('/api/v1/devices/zones')

export const fetchCameras = () =>
  request<ApiCamera[]>('/api/v1/devices/cameras')

export const probeCamera = (payload: ProbeRequestPayload) =>
  request<ProbeResult>('/api/v1/devices/cameras/probe', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const addCamera = (payload: AddCameraPayload) =>
  request<AddCameraResponse>('/api/v1/devices/cameras', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const deleteCamera = async (cameraId: string): Promise<void> => {
  const res = await fetch(`${BASE}/api/v1/devices/cameras/${cameraId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(errorMessage(body, res.status))
  }
}
```

- [ ] **Step 3: `frontend/src/lib/streamUrl.ts`** (pure, erasable-only TypeScript so it can be run by Node):

```ts
export interface ParsedStreamUrl {
  scheme:   'rtsp' | 'http'
  host:     string
  port:     number | null
  username: string
  password: string
  path:     string
}

const safeDecode = (s: string): string => {
  try { return decodeURIComponent(s) } catch { return s }
}

/**
 * Split a pasted camera URL into form fields. Credentials end at the LAST '@' before the first '/',
 * so an unencoded '@' in the password is tolerated. Returns null when it cannot be understood.
 */
export const parseStreamUrl = (input: string): ParsedStreamUrl | null => {
  const raw = input.trim()
  if (!raw) return null
  const m = /^([A-Za-z][A-Za-z0-9+.-]*):\/\//.exec(raw)
  const scheme = (m ? m[1] : 'rtsp').toLowerCase()
  if (scheme !== 'rtsp' && scheme !== 'http' && scheme !== 'https') return null
  const rest = m ? raw.slice(m[0].length) : raw

  const slash = rest.indexOf('/')
  const authority = slash === -1 ? rest : rest.slice(0, slash)
  const path = slash === -1 ? '/' : rest.slice(slash)

  const at = authority.lastIndexOf('@')
  const userinfo = at === -1 ? '' : authority.slice(0, at)
  const hostport = at === -1 ? authority : authority.slice(at + 1)
  const colon = userinfo.indexOf(':')
  const username = safeDecode(colon === -1 ? userinfo : userinfo.slice(0, colon))
  const password = colon === -1 ? '' : safeDecode(userinfo.slice(colon + 1))

  let host = hostport
  let port: number | null = null
  if (hostport.startsWith('[')) {
    const end = hostport.indexOf(']')
    if (end === -1) return null
    host = hostport.slice(1, end)
    const tail = hostport.slice(end + 1)
    if (tail) {
      if (!/^:\d+$/.test(tail)) return null
      port = Number(tail.slice(1))
    }
  } else if ((hostport.match(/:/g) ?? []).length === 1) {
    const [h, p] = hostport.split(':')
    if (!/^\d+$/.test(p)) return null
    host = h
    port = Number(p)
  }
  if (!host) return null
  if (port !== null && (port < 1 || port > 65535)) return null

  return { scheme: scheme === 'rtsp' ? 'rtsp' : 'http', host, port, username, password, path }
}
```

Throwaway check (not committed) `/d/tmp/streamurl-check.mts`:

```ts
import assert from 'node:assert/strict'
import { parseStreamUrl } from 'file:///D:/Visionix/frontend/src/lib/streamUrl.ts'

assert.deepEqual(parseStreamUrl('rtsp://admin:pa@ss@192.168.1.64:554/Streaming/Channels/101'),
  { scheme: 'rtsp', host: '192.168.1.64', port: 554, username: 'admin', password: 'pa@ss', path: '/Streaming/Channels/101' })
assert.deepEqual(parseStreamUrl('192.168.1.20:8554/stream1'),
  { scheme: 'rtsp', host: '192.168.1.20', port: 8554, username: '', password: '', path: '/stream1' })
assert.deepEqual(parseStreamUrl('rtsp://a%20b:p%40ss@[fe80::1]:8554/x'),
  { scheme: 'rtsp', host: 'fe80::1', port: 8554, username: 'a b', password: 'p@ss', path: '/x' })
assert.equal(parseStreamUrl('http://cam.local:81/stream')?.scheme, 'http')
assert.equal(parseStreamUrl('ftp://x/y'), null)
assert.equal(parseStreamUrl('rtsp://h:99999/x'), null)
assert.equal(parseStreamUrl('  '), null)
console.log('streamUrl OK')
```

Run: `cd frontend && node --experimental-strip-types /d/tmp/streamurl-check.mts` → `streamUrl OK`.

- [ ] **Step 4: `AddDeviceModal.tsx`** — replace the whole file with:

```tsx
import { useState, useEffect, useRef } from 'react'
import {
  CloseOutlined,
  AddOutlined,
  CheckCircleOutline,
  ErrorOutline,
  WifiOutlined,
  VisibilityOutlined,
  VisibilityOffOutlined,
} from '@mui/icons-material'
import { addCamera, fetchZones, probeCamera } from '../../api/devices'
import { useDevices } from '../../contexts/DeviceContext'
import { parseStreamUrl } from '../../lib/streamUrl'
import { SegmentedControl } from '../ui/SegmentedControl'
import type { AddCameraPayload, ApiCamera, ApiZone, ProbeRequestPayload, ProbeResult } from '../../types/device'

type Phase = 'form' | 'connecting' | 'success' | 'error'
type Protocol = 'rtsp' | 'http'

const BRANDS: { value: string; label: string }[] = [
  { value: 'auto',      label: 'Auto-detect' },
  { value: 'hikvision', label: 'Hikvision' },
  { value: 'dahua',     label: 'Dahua / Amcrest' },
  { value: 'reolink',   label: 'Reolink' },
  { value: 'tapo',      label: 'TP-Link Tapo / VIGI' },
  { value: 'uniview',   label: 'Uniview' },
  { value: 'axis',      label: 'Axis' },
  { value: 'foscam',    label: 'Foscam' },
  { value: 'other',     label: 'Other / not listed' },
]

const INPUT =
  'w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 text-gray-800 ' +
  'focus:outline-none focus:ring-2 focus:ring-[#008080]/40 focus:border-[#008080]'
const LABEL = 'block text-xs font-semibold text-gray-600 mb-1.5'

export const AddDeviceModal = () => {
  const { isModalOpen, closeModal, refresh, zones: ctxZones } = useDevices()

  const [zones,       setZones]       = useState<ApiZone[]>([])
  const [purok,       setPurok]       = useState('')
  const [customPurok, setCustomPurok] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [protocol,    setProtocol]    = useState<Protocol>('rtsp')
  const [host,        setHost]        = useState('')
  const [port,        setPort]        = useState('')
  const [username,    setUsername]    = useState('')
  const [password,    setPassword]    = useState('')
  const [showPw,      setShowPw]      = useState(false)
  const [brand,       setBrand]       = useState('auto')
  const [path,        setPath]        = useState('')
  const [pasteUrl,    setPasteUrl]    = useState('')
  const [pasteError,  setPasteError]  = useState('')
  const [showAdv,     setShowAdv]     = useState(false)
  const [phase,       setPhase]       = useState<Phase>('form')
  const [errorMsg,    setErrorMsg]    = useState('')
  const [testing,     setTesting]     = useState(false)
  const [probe,       setProbe]       = useState<ProbeResult | null>(null)
  const [added,       setAdded]       = useState<ApiCamera | null>(null)

  const firstInputRef = useRef<HTMLInputElement>(null)

  const isCustom    = purok === '__new__'
  const activePurok = isCustom ? customPurok.trim() : purok

  useEffect(() => {
    if (!isModalOpen) return
    setPhase('form'); setPurok(''); setCustomPurok(''); setDisplayName('')
    setProtocol('rtsp'); setHost(''); setPort(''); setUsername(''); setPassword(''); setShowPw(false)
    setBrand('auto'); setPath(''); setPasteUrl(''); setPasteError(''); setShowAdv(false)
    setErrorMsg(''); setTesting(false); setProbe(null); setAdded(null)
    setTimeout(() => firstInputRef.current?.focus(), 80)
  }, [isModalOpen])

  useEffect(() => {
    if (!isModalOpen) return
    if (ctxZones.length > 0) setZones(ctxZones)
    fetchZones().then(setZones).catch(() => {})
  }, [isModalOpen, ctxZones])

  if (!isModalOpen) return null

  const clearProbe = () => { if (probe) setProbe(null) }

  const buildRequest = (): ProbeRequestPayload | null => {
    if (!host.trim()) return null
    const portNum = port.trim() ? Number(port) : undefined
    if (portNum !== undefined && (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535)) return null
    return {
      protocol,
      host:     host.trim(),
      port:     portNum,
      username: username || undefined,
      password: password || undefined,
      brand:    protocol === 'rtsp' ? brand : undefined,
      path:     path.trim() || undefined,
    }
  }

  const applyPastedUrl = () => {
    const parsed = parseStreamUrl(pasteUrl)
    if (!parsed) { setPasteError('That does not look like a camera URL (rtsp://user:pass@host:554/path).'); return }
    setPasteError('')
    setProtocol(parsed.scheme)
    setHost(parsed.host)
    setPort(parsed.port ? String(parsed.port) : '')
    setUsername(parsed.username)
    setPassword(parsed.password)
    setPath(parsed.path === '/' ? '' : parsed.path)
    setBrand('auto')
    setProbe(null)
  }

  const runTest = async () => {
    const req = buildRequest()
    if (!req) { setProbe({ ok: false, stage: 'input', message: 'Enter the camera\u2019s IP address and a valid port.', hint: '', url_clean: null, width: null, height: null, upgraded_from_sub: false, brand_guess: null, tried: [] }); return }
    setTesting(true); setProbe(null)
    try {
      setProbe(await probeCamera(req))
    } catch (err: unknown) {
      setProbe({ ok: false, stage: 'network', message: err instanceof Error ? err.message : 'Test failed', hint: 'Is the backend running?', url_clean: null, width: null, height: null, upgraded_from_sub: false, brand_guess: null, tried: [] })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = async () => {
    const req = buildRequest()
    if (!req || !activePurok) return
    const payload: AddCameraPayload = {
      ...req,
      display_name: displayName.trim() || activePurok,
      purok_name:   activePurok,
    }
    setPhase('connecting')
    try {
      setAdded(await addCamera(payload))
      await refresh()
      setPhase('success')
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed')
      setPhase('error')
    }
  }

  const handleClose = () => { if (phase !== 'connecting') closeModal() }
  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Escape') handleClose() }

  const canSubmit = !!activePurok && !!host.trim()

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Add Device"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={handleClose} aria-hidden="true" />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">

        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#008080]/10 flex items-center justify-center">
              <AddOutlined style={{ fontSize: 18 }} className="text-[#008080]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Add Device</h2>
              <p className="text-[10px] text-gray-400">Connect any RTSP or HTTP camera</p>
            </div>
          </div>
          {phase !== 'connecting' && (
            <button type="button" onClick={handleClose} aria-label="Close"
              className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors text-gray-400">
              <CloseOutlined style={{ fontSize: 16 }} />
            </button>
          )}
        </div>

        <div className="px-5 py-5 overflow-y-auto">

          {phase === 'form' && (
            <div className="space-y-4">

              <div>
                <label className={LABEL}>Purok / Zone <span className="text-red-400">*</span></label>
                <select
                  title="Purok or zone" value={purok} onChange={(e) => setPurok(e.target.value)}
                  className={`${INPUT} bg-white appearance-none`}
                >
                  <option value="" disabled>Select a purok…</option>
                  {zones.map((z) => (<option key={z.id} value={z.name}>{z.name}</option>))}
                  <option value="__new__">+ Add new purok…</option>
                </select>
                {isCustom && (
                  <input ref={firstInputRef} type="text" value={customPurok}
                    onChange={(e) => setCustomPurok(e.target.value)} placeholder="e.g. Purok 5"
                    className={`${INPUT} mt-2`} />
                )}
              </div>

              <div>
                <label className={LABEL}>Display name <span className="text-gray-300 font-normal">(optional)</span></label>
                <input ref={!isCustom ? firstInputRef : undefined} type="text" value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Corner cam near plaza"
                  className={INPUT} />
              </div>

              <div>
                <label className={LABEL}>Camera type</label>
                <SegmentedControl
                  options={[{ value: 'rtsp' as Protocol, label: 'RTSP camera' }, { value: 'http' as Protocol, label: 'HTTP / MJPEG' }]}
                  value={protocol}
                  onChange={(v) => { setProtocol(v); clearProbe() }}
                  ariaLabel="Camera type"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className={LABEL}>IP address / host <span className="text-red-400">*</span></label>
                  <input type="text" value={host} onChange={(e) => { setHost(e.target.value); clearProbe() }}
                    placeholder="192.168.1.64" autoCapitalize="off" spellCheck={false}
                    className={`${INPUT} font-mono`} />
                </div>
                <div>
                  <label className={LABEL}>Port</label>
                  <input type="text" inputMode="numeric" value={port}
                    onChange={(e) => { setPort(e.target.value.replace(/\D/g, '')); clearProbe() }}
                    placeholder={protocol === 'rtsp' ? '554' : '80'} className={`${INPUT} font-mono`} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={LABEL}>Username</label>
                  <input type="text" value={username} onChange={(e) => { setUsername(e.target.value); clearProbe() }}
                    autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="admin" className={INPUT} />
                </div>
                <div>
                  <label className={LABEL}>Password</label>
                  <div className="relative">
                    <input type={showPw ? 'text' : 'password'} value={password}
                      onChange={(e) => { setPassword(e.target.value); clearProbe() }}
                      autoComplete="new-password" spellCheck={false} className={`${INPUT} pr-9`} />
                    <button type="button" onClick={() => setShowPw((s) => !s)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showPw ? <VisibilityOffOutlined style={{ fontSize: 18 }} /> : <VisibilityOutlined style={{ fontSize: 18 }} />}
                    </button>
                  </div>
                </div>
              </div>

              {protocol === 'rtsp' && (
                <div>
                  <label className={LABEL}>Brand</label>
                  <select title="Camera brand" value={brand} onChange={(e) => { setBrand(e.target.value); clearProbe() }}
                    className={`${INPUT} bg-white appearance-none`}>
                    {BRANDS.map((b) => (<option key={b.value} value={b.value}>{b.label}</option>))}
                  </select>
                  <p className="mt-1.5 text-[10px] text-gray-400">
                    Auto-detect tries the known paths and always picks the highest-resolution stream.
                  </p>
                </div>
              )}

              <div>
                <button type="button" onClick={() => setShowAdv((s) => !s)}
                  className="text-xs font-semibold text-[#008080] hover:underline">
                  {showAdv ? 'Hide advanced options' : 'Advanced options'}
                </button>
                {showAdv && (
                  <div className="mt-3 space-y-3 rounded-xl bg-gray-50 border border-gray-100 p-3">
                    <div>
                      <label className={LABEL}>Stream path <span className="text-gray-300 font-normal">(optional)</span></label>
                      <input type="text" value={path} onChange={(e) => { setPath(e.target.value); clearProbe() }}
                        placeholder="/Streaming/Channels/101" className={`${INPUT} font-mono bg-white`} />
                      <p className="mt-1 text-[10px] text-gray-400">
                        If you enter a sub-stream path, it is upgraded to the main (HD) stream when possible.
                      </p>
                    </div>
                    <div>
                      <label className={LABEL}>Or paste a full URL</label>
                      <div className="flex gap-2">
                        <input type="text" value={pasteUrl} onChange={(e) => { setPasteUrl(e.target.value); setPasteError('') }}
                          placeholder="rtsp://user:pass@192.168.1.64:554/path" spellCheck={false}
                          className={`${INPUT} font-mono bg-white`} />
                        <button type="button" onClick={applyPastedUrl} disabled={!pasteUrl.trim()}
                          className="shrink-0 px-3 text-xs font-semibold text-[#008080] border border-[#008080]/30 rounded-xl
                            hover:bg-[#008080]/5 disabled:opacity-40 disabled:cursor-not-allowed">
                          Fill fields
                        </button>
                      </div>
                      {pasteError && <p className="mt-1 text-[11px] text-red-500">{pasteError}</p>}
                    </div>
                  </div>
                )}
              </div>

              {probe && (
                <div role="status"
                  className={`rounded-xl border px-3 py-2.5 text-xs ${
                    probe.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
                  }`}>
                  <p className="font-semibold flex items-center gap-1.5">
                    {probe.ok ? <CheckCircleOutline style={{ fontSize: 16 }} /> : <ErrorOutline style={{ fontSize: 16 }} />}
                    {probe.message}
                  </p>
                  {probe.ok && probe.width && (
                    <p className="mt-1">
                      {probe.width}&times;{probe.height} main stream
                      {probe.upgraded_from_sub ? ' (upgraded from a sub-stream)' : ''}
                    </p>
                  )}
                  {probe.hint && <p className="mt-1 opacity-90">{probe.hint}</p>}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={handleClose}
                  className="py-2.5 px-4 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="button" onClick={runTest} disabled={!host.trim() || testing}
                  className="flex-1 py-2.5 text-sm font-semibold text-[#008080] border border-[#008080]/40 rounded-xl
                    hover:bg-[#008080]/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  {testing ? 'Testing…' : 'Test connection'}
                </button>
                <button type="button" onClick={handleSubmit} disabled={!canSubmit || testing}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080] rounded-xl hover:bg-teal-700
                    disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5">
                  <WifiOutlined style={{ fontSize: 16 }} />
                  Add camera
                </button>
              </div>
            </div>
          )}

          {phase === 'connecting' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full border-4 border-[#008080]/20 border-t-[#008080] animate-spin" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Testing connection…</p>
                <p className="text-xs text-gray-400 mt-0.5">Finding the best stream for {host.trim()}</p>
              </div>
            </div>
          )}

          {phase === 'success' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <CheckCircleOutline style={{ fontSize: 56 }} className="text-[#008080]" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Camera connected!</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {displayName.trim() || activePurok} has been added to {activePurok}
                  {added?.width ? ` \u00b7 ${added.width}\u00d7${added.height}` : ''}
                </p>
              </div>
              <button type="button" onClick={handleClose}
                className="mt-1 px-6 py-2 text-sm font-semibold text-white bg-[#008080] rounded-full hover:bg-teal-700 transition-colors">
                Done
              </button>
            </div>
          )}

          {phase === 'error' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <ErrorOutline style={{ fontSize: 56 }} className="text-red-400" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Connection failed</p>
                <p className="text-xs text-red-500 mt-1 max-w-[300px] text-center">{errorMsg}</p>
              </div>
              <div className="flex gap-2 w-full">
                <button type="button" onClick={handleClose}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="button" onClick={() => setPhase('form')}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080] rounded-xl hover:bg-teal-700 transition-colors">
                  Try again
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default AddDeviceModal
```

- [ ] **Step 5: Tile widths.**
  - `CCTVCard.tsx`: change the import to `import { getCameraStreamUrl, TILE_PREVIEW_WIDTH } from '../../../api/devices'` and the helper to `cam.protocol === 'http' ? cam.stream_url : getCameraStreamUrl(cam.id, TILE_PREVIEW_WIDTH)`. **Note:** for HTTP cameras `cam.stream_url` is now the credential-free URL; HTTP cameras that need credentials must go through the `/proxy` route — change the helper to always use `getCameraStreamUrl(cam.id, TILE_PREVIEW_WIDTH)` when `cam.has_credentials`, i.e. `cam.protocol === 'http' && !cam.has_credentials ? cam.stream_url : getCameraStreamUrl(cam.id, TILE_PREVIEW_WIDTH)`.
  - `MonitoringPage.tsx`: change the import to include `TILE_PREVIEW_WIDTH` and the map to `getCameraStreamUrl(c.id, TILE_PREVIEW_WIDTH)`. Leave `CameraDetailView.tsx` as is (its `getCameraStreamUrl(camera)` is the HD default).
- [ ] **Step 6: Verify** — `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\).*//' | sort | uniq -c` → exactly the 11 pre-existing errors (AccidentAlert 1, AlertFeed 1, SystemHealthPanel 1, MapSidebar 2, MapView 2, useMonitoringAlerts 2, PendingPage 1, ProfilePage 1), none in `types/`, `api/`, `lib/`, `components/modals/`, `pages/dashboard/components/CCTVCard.tsx`, `pages/monitoring/MonitoringPage.tsx`. `cd frontend && npx eslint src/components/modals/AddDeviceModal.tsx src/api/devices.ts src/lib/streamUrl.ts 2>&1 | tail -15` → no errors (fix any you introduced). `cd frontend && TMPDIR=/d/tmp npx vite build --outDir /d/tmp/vite-adddevice --emptyOutDir` succeeds, then `rm -rf /d/tmp/vite-adddevice`. The streamUrl Node check passes. No browser: the form's look/behavior is `IMPLEMENTED_NOT_VERIFIED`.
- [ ] **Step 7: Commit** — `git add frontend/src/types/device.ts frontend/src/api/devices.ts frontend/src/lib/streamUrl.ts frontend/src/components/modals/AddDeviceModal.tsx frontend/src/pages/dashboard/components/CCTVCard.tsx frontend/src/pages/monitoring/MonitoringPage.tsx && git commit -m "feat(devices): structured Add Device form with Test connection, credential-free camera types and HD/tile preview widths"`

---

### Task 14: Final verification (controller-run; no new features)

**Files:** none modified (fix in the file where a problem is found and say so in the commit).

- [ ] **Step 1: Backend tests** — `cd D:\Visionix\backend && venv\Scripts\python.exe -m unittest discover -s tests -t . -v` → all pass, count printed.
- [ ] **Step 2: Compile** — `venv\Scripts\python.exe -m compileall -q app scripts` → no output.
- [ ] **Step 3: Migration** — `venv\Scripts\python.exe -m alembic heads` → single head `b3f9c2a17d54`; `venv\Scripts\python.exe -m alembic upgrade a848f40c29bb:b3f9c2a17d54 --sql` prints the ADD COLUMN statements. **Do NOT run `alembic upgrade` without `--sql`.**
- [ ] **Step 4: No credential leaks** — `git grep -n -iE "password" -- backend/app | grep -v "password_enc\|password:\|\.password\|Password\|def \|\"password\"" | head` and read hits; confirm no log/print/response includes a password or a credentialed URL (`git grep -n "print(" backend/app/services/detection | grep -i "url"` shows only `redact_url` uses).
- [ ] **Step 5: Scope** — `git diff main --stat` lists only files named in the File Structure section; `git diff main --stat -- frontend/package.json frontend/package-lock.json backend/requirements.txt` shows ONLY `backend/requirements.txt` (+1 line).
- [ ] **Step 6: Frontend** — as Task 13 Step 6 (tsc = 11 pre-existing, vite build OK).
- [ ] **Step 7: Hand-off (do not claim verified)** — list for the user: (1) apply the migration when ready: stop the backend, back up the DB, `cd backend`, `venv\Scripts\python.exe -m alembic upgrade head`, then start the backend (the new model columns need it); (2) set `CAMERA_SECRET_KEY` in `backend/.env` and back it up (dev falls back to a git-ignored `backend/.camera_key`); (3) run `venv\Scripts\python.exe scripts\probe_camera.py --host <camera ip> --user <user>` against each real camera and send the output; (4) `IMPLEMENTED_NOT_VERIFIED`: real-camera compatibility, HD image quality in the browser, playback of HD clips, multi-camera CPU load, Add Device form visuals; (5) known leftovers: plate/colour crops still use the 640px frame; the API remains unauthenticated (the probe endpoint is LAN-reachable; SSRF guard blocks link-local only).
