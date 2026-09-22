# Remote Mobile CCTV Sprint

Run the mandatory sprint process for:

"An authorized Visionix user can view a permitted CCTV live stream from a phone while physically outside the CCTV site's local network."

## Think
Inspect:
- MediaMTX camera path;
- FastAPI auth/RBAC;
- PWA;
- KVS WebRTC;
- AWS IAM;
- signaling channels;
- network egress;
- STUN/TURN reachability;
- Cloudflare control path.

## Plan
Acceptance includes:
- off-site phone/browser;
- no direct RTSP;
- authorized success;
- unauthorized denial;
- session TTL;
- reconnect;
- AWS outage local-safe.

## Design
Use:
- control plane through Visionix API;
- media plane through KVS WebRTC;
- edge master/producer;
- phone viewer;
- short-lived AWS viewer authorization.

## Build
Implement end-to-end.

## Review
Mandatory:
- Network;
- AWS;
- Security;
- Architect;
- Frontend/UX.

## Test
Use `docs/qa/05_REMOTE_VIEW_TESTS.md`.

## Ship
Deploy and repeat off-site smoke test.

Loop until production-grade.
