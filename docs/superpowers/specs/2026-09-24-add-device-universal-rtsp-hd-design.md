# Add Device — universal RTSP cameras, automatic URL formatting, always-HD, always-on

## Context

Today "Add Device" is one free-text Stream URL field (`frontend/src/components/modals/AddDeviceModal.tsx`).
Findings from reading the current code:

- Credentials must be typed inside the URL; only the **password** is percent-encoded, and only at runtime
  (`_sanitize_rtsp_url` in `backend/app/services/detection/stream_handler.py`) — not the username.
- The backend does **not** test RTSP connections (`_validate_rtsp` in `services/device_service.py` only checks
  that a hostname exists), so a wrong path or password is reported as success and fails silently later.
- Whatever URL the user pastes is what streams — no main/sub-stream awareness, so a sub-stream URL silently
  yields low resolution. No vendor path knowledge anywhere.
- Every frame is downscaled to 640px wide in `StreamHandler._drain_cap` before the AI, the MJPEG preview
  (JPEG q70) and the rolling clip buffer (`FrameBuffer`, raw frames) all see it — evidence clips/snapshots are small.
- `Camera.stream_url` stores the password in plain text and the API (`CameraResponse.stream_url`) returns it to
  the browser (visible in `CameraDetailView`).
- Cameras start only when a viewer opens a stream/WebSocket (`detection_manager.start` is called from the proxy
  and WS handlers, not at boot); `Camera.status` is a constant `"online"`. Each camera already has its own reader
  and worker thread; all workers share one `VehicleDetector`.
- No MediaMTX in the repo (only docs). Backend has no test runner (`pytest` not installed); `cryptography` is
  installed transitively but not in `requirements.txt`.

Decisions made with the user in brainstorming:
1. **Structured form** (host, port, username, password, brand = "Auto-detect") + an "Advanced: paste full URL"
   option; system builds/normalizes the URL, tests it, and stores the working one.
2. **Always the clearer (HD) stream**, end to end: HD for preview, clips and snapshots; only the AI copy is
   downscaled.
3. **Any number of cameras at any reachable IP/port/hostname run simultaneously**, all started automatically
   at backend boot with auto-reconnect, and **clear diagnostics** when Add fails. (The app cannot make an
   unreachable/isolated network reachable — it tells the user precisely which layer failed.)
4. Approach **A — probe, then pick**: RTSP handshake per candidate path for precise errors, OpenCV frame read to
   measure resolution, keep the largest.

## Goals

- Add any RTSP (and HTTP/MJPEG) camera by IP + username + password (+ optional brand/path) with no manual URL crafting.
- Automatically produce a valid URL (encoding, defaults, trimming) and verify it against the real camera.
- Always resolve to and stream the highest-resolution stream the camera offers.
- Explain failures by stage with an actionable message.
- Never store/return/log camera passwords in the clear.
- All saved cameras run continuously and independently, without an open viewer.

## Non-goals

- ONVIF discovery / WS-Discovery scanning; network fixes (repeater/AP isolation); cameras at remote sites,
  MediaMTX/WebRTC path; an edit-camera screen; browser H.265 playback (the server decodes, browser gets JPEG);
  API authentication (pre-existing gap, tracked separately).
- Proving compatibility with every camera brand without the hardware: real-camera compatibility stays
  `IMPLEMENTED_NOT_VERIFIED` until the user's cameras are probed (see Testing).

## Add Device form (frontend)

- Fields: purok (existing), display name (optional), **protocol** RTSP (default) | HTTP/MJPEG.
  RTSP: **host/IP**, **port** (default 554), **username**, **password**, **brand** (Auto-detect default;
  list: Hikvision, Dahua/Amcrest, Reolink, TP-Link Tapo/VIGI, Uniview, Axis, Foscam, Other), optional
  **path** (Advanced). HTTP: URL as today (existing behavior, plus optional username/password).
- **Advanced → paste full URL**: parsed into the fields above (host, port, credentials percent-decoded, path);
  the fields become the source of truth.
- Password field is masked with a show/hide toggle; never echoed after submit.
- **Test connection** → `POST /api/v1/devices/cameras/probe`; shows the staged result (see Probe). **Add camera**
  is enabled after a successful probe *or* offered as "Add anyway" for a non-fatal stage (e.g. decode warning),
  and the server re-probes on add — the browser can never skip the check.
- Success state shows "1920×1080 main stream" (resolution + whether it was upgraded from a sub-stream).
- Existing look/feel (teal, `Card`/modal styles) preserved.

## Probe service (backend) — `services/camera_probe.py`

Input: `{protocol, host, port, username, password, brand, path?}` (or a full URL, normalized first).
Output: `{ok, stage, message, hint, resolved: {url_clean, width, height, upgraded_from_sub, brand_guess}, tried: [...]}`
(the response never contains the password; `url_clean` has no credentials).

Stages, sequential, first failure stops the probe:

1. **input** — validate host (IPv4/IPv6/hostname), port range 1–65535.
2. **dns** — resolve hostname (skipped for IP literals).
3. **tcp** — connect with 3 s timeout. Timeout/no route → "Host not reachable from this PC — powered off, wrong
   IP, or on a different/isolated network (e.g. repeater client isolation)". Refused → "Port N is closed — RTSP
   disabled or a different port".
4. **rtsp** — for each candidate path (order below): RTSP `OPTIONS` (the `Server` header is used, best-effort, to
   re-order candidates by brand), then `DESCRIBE` with Basic **or** Digest auth per the camera's challenge.
   - **401/403 on the first authenticated request → STOP immediately** ("Camera rejected the username/password")
     — never retry other paths with rejected credentials (many cameras lock an account after a few failures).
   - 404/454/other → next candidate; 200 → candidate is *live*.
5. **path** — no candidate live: "Camera reachable and login accepted, but no known stream path — enter the path
   under Advanced (see the camera's manual/app)".
6. **decode** — for each live candidate (max 4, one at a time, closed between attempts to respect the camera's
   session limit): open with OpenCV/FFmpeg (existing dependency), read a frame within 8 s, record width×height.
   No frame → "Stream opens but no video arrives (codec/bandwidth)". Pick the candidate with the **largest
   pixel count** (ties → higher priority). 
7. **ok** — return resolved URL + resolution.

Budgets: overall probe cap 30 s; per-step timeouts as above. Concurrent probes limited (semaphore, default 3).
SSRF guard: reject link-local/cloud-metadata ranges (169.254.0.0/16, fe80::/10, `metadata.*`); loopback allowed
(dev RTSP simulators) — the API is LAN-scoped and unauthenticated today (noted, not solved here).

### Candidate paths (data, `services/rtsp_paths.py`, extensible)

Each entry: brand, `main`, `sub`, notes. Auto-detect tries brands in this order until one is live (Server-header
hint moves a brand to the front): Hikvision `/Streaming/Channels/101` (`102`); Dahua/Amcrest
`/cam/realmonitor?channel=1&subtype=0` (`subtype=1`); Reolink `/h264Preview_01_main` and
`/Preview_01_main` (`_sub`); TP-Link Tapo/VIGI `/stream1` (`/stream2`); Uniview `/media/video1` and
`/unicast/c1/s0/live` (`video2`, `s1`); Axis `/axis-media/media.amp`; Foscam `/videoMain` (`/videoSub`);
generic `/stream1`, `/live`, `/1`, `/11`, `/h264`, `/ch0_0.h264`. NVR/multi-channel: channel N maps to
Hikvision `N01`, Dahua `channel=N` (form has an optional "Channel" in Advanced).

### Sub-stream → main-stream upgrade

When the user supplies a path, it is matched against the table's `sub` patterns; a match is rewritten to the
paired `main`, probed, and used if it opens with ≥ the original's resolution (otherwise the user's URL is kept
with the warning "this looks like a low-resolution stream").

## URL normalization — `services/rtsp_url.py` (pure)

`build_rtsp_url(host, port, username, password, path)` and `parse_rtsp_url(url)`:
percent-encode username **and** password (`safe=""`), bracket IPv6 hosts, default scheme `rtsp://` and port 554,
trim whitespace, collapse duplicate slashes in the path, keep query strings (`?channel=1&subtype=0`);
`redact_url(url)` replaces credentials with `***` for every log/error message; parsing tolerates `@`/`:` in
passwords (split at the last `@`).

## Data model & credentials

- Alembic migration (revision after the current head `a848f40c29bb`): add to `cameras`: `username`
  (String 100, null), `password_enc` (Text, null), `width` (Integer, null), `height` (Integer, null).
  Data step: for existing rows whose `stream_url` embeds credentials, split them into `username`/`password_enc`
  and rewrite `stream_url` clean (no rows exist today; the step is still written and tested on a temp DB).
- `stream_url` (existing column) becomes the **clean URL** (no credentials).
- Encryption: Fernet via `cryptography` (added to `requirements.txt`). Key from env `CAMERA_SECRET_KEY`; in dev,
  if absent, generated once into `backend/.camera_key` (git-ignored; add to `.gitignore`); `.env.example`
  documents the variable with a placeholder. A missing/invalid key at runtime → cameras with stored
  credentials show `status = offline` with a clear reason instead of crashing.
- `services/camera_credentials.py`: `encrypt(str)`, `decrypt(str)`, and `camera_stream_url(camera)` — the
  only place that assembles the full authenticated URL, used only by the stream reader.
- API: `CameraCreate` gains the structured fields (keeps accepting a legacy full `stream_url`); `CameraResponse`
  returns the clean `stream_url`, `has_credentials`, `width`, `height` — **never the password**;
  frontend `types/device.ts` and `CameraDetailView` updated (no credential display).

## HD streaming path

- `StreamHandler` reads the main stream and emits **two things per frame tick**: the HD frame (width capped at
  `STREAM_MAX_WIDTH`, default 1920, aspect preserved) and a 640px copy for the AI at ≤ `AI_MAX_FPS` (default 5)
  per camera. (HTTP/snapshot sources follow the same rule.)
- **FrameBuffer**: stores JPEG-compressed HD frames (quality ~85, ≈150 KB @1080p → ~30 MB/camera for 20 s at
  10 fps vs ~1.2 GB raw); decodes once when a clip is saved; the MP4 is written at the stream's real
  resolution. Snapshots (`event_logger`) use the HD frame.
- **Preview**: `GET /devices/cameras/{id}/proxy?w=<width>`; `w` capped by `STREAM_MAX_WIDTH`; detail/full-screen
  requests HD, dashboard tiles request `TILE_PREVIEW_WIDTH` (default 960); JPEG quality 82; frames are encoded
  once per distinct requested width and shared among that width's subscribers. Existing default (no `w`) = HD.
- AI input unchanged in size/behavior (YOLO already resizes to 640) so detection accuracy/latency are preserved.

## Always-on lifecycle & status

- On backend startup (`main.py` `_startup`): load all cameras and `detection_manager.start` each with its
  decrypted URL; reconnect with the existing back-off; `stop` on delete. `start` stays idempotent, so the proxy/WS
  calls keep working.
- `Camera.status` reflects the connection: `online` after frames flow, `offline` on repeated open failures
  (with `last_error` kept in memory/logged redacted); the dashboard already reads `status`.
- Per-camera isolation: one camera's failure/reconnect never blocks another (existing thread-per-camera design is
  kept); AI rate cap prevents HD cameras from starving the shared detector.

## Security

Passwords encrypted at rest; never in API responses, UI, or logs (`redact_url` at every log site, including
`stream_handler` prints and probe errors); probe SSRF guard + concurrency limit; the CLI tool and probe output
show `url_clean`, never credentials; `.camera_key` and real `.env` are git-ignored (consistent with the
repo-wide GitHub exclusions).

## Testing

No frontend/backend runner exists and none is added: **`unittest` (stdlib)** in `backend/tests/`, run as
`venv\Scripts\python.exe -m unittest discover backend/tests`.
- URL builder/parser matrix (`@ : / % space`, IPv6, hostnames, query strings, legacy embedded credentials).
- Sub→main rewrite table; brand candidate ordering; `Server`-header hinting.
- RTSP client: OPTIONS/DESCRIBE parsing, Basic and Digest response computation (known-answer test).
- **Fake RTSP server** (asyncio) covering every stage: connection refused, timeout, 401 (asserts the probe stops
  after one credentialed attempt), 404 on all paths, 200 with SDP.
- Fernet round trip, missing/invalid key behavior; migration credential split on a temp SQLite DB; redaction.
- Frontend: `tsc --noEmit`, `vite build`, dev-server module transforms (as in prior work).
- **`backend/scripts/probe_camera.py`** — CLI (`--host --port --user --brand …`, password via prompt/env) that runs
  the same probe against a real camera and prints stage/result/resolution (never the password) so the user can
  verify their actual cameras.
Real-camera compatibility, HD image quality, live preview at HD, clip playback at native resolution, and
multi-camera load are `IMPLEMENTED_NOT_VERIFIED` until run on the user's hardware.

## Configuration (defaults; all env-overridable)

`STREAM_MAX_WIDTH=1920`, `TILE_PREVIEW_WIDTH=960`, `AI_MAX_FPS=5`, `PROBE_TIMEOUT=30`, `PROBE_MAX_CONCURRENT=3`,
`CAMERA_SECRET_KEY` (required in production).

## File structure

Backend: `services/rtsp_url.py`, `services/rtsp_paths.py`, `services/rtsp_client.py` (OPTIONS/DESCRIBE, Basic/Digest),
`services/camera_probe.py`, `services/camera_credentials.py`; modified: `models/device.py`, `schemas/device.py`,
`api/v1/devices.py` (probe endpoint, structured create, `proxy?w=`), `repositories/device_repository.py`,
`services/device_service.py` (uses probe), `services/detection/{stream_handler,frame_buffer,detection_manager,event_logger}.py`,
`main.py` (boot start), `core/config.py`, `alembic/versions/<new>.py`, `requirements.txt`, `.env.example`, `.gitignore`;
`backend/tests/*`, `backend/scripts/probe_camera.py`.
Frontend: `AddDeviceModal.tsx` (structured form + probe UI), `api/devices.ts`, `types/device.ts`,
`CameraDetailView.tsx` (no credential display), `CCTVCard.tsx` (tile width param).

## Open questions / risks

- Defaults to confirm: 1920 cap, 960 tiles, 5 fps AI, always-on start at boot (constant CPU use even with no
  viewers — matches the repo's "local detection must not stop" rule).
- Brand path table is best-effort; unknown models need the Advanced path. Table is data, easy to extend.
- Probing opens camera sessions: capped (4 decodes, one at a time) to stay under cameras' concurrent-session limits.
- H.265 main streams depend on the installed OpenCV/FFmpeg build; unsupported codec is reported at the decode stage.
- The unauthenticated API (pre-existing) means the probe endpoint is reachable by anyone on the LAN; guard limits
  blast radius but does not replace API auth.
