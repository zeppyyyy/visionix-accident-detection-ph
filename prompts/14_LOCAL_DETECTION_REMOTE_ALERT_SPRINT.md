# Local Detection → Remote Responder Alert Sprint

Run the mandatory:

**Think → Plan → Design → Build → Review → Test → Ship**

Goal:
When Visionix detects/validates an accident locally, authorized responders who are far away—including responders currently watching CCTV through KVS WebRTC—receive a realtime application notification.

## Think
Inspect:
- local inference → incident creation;
- current alert tables/services;
- FastAPI WebSocket implementation;
- Cloudflare Tunnel path;
- KVS viewer;
- existing notification UI;
- existing RBAC;
- reconnect logic.

## Plan
Acceptance:
- off-site responder receives local incident alert;
- KVS video does not stop;
- no duplicate logical alerts;
- acknowledgement is durable;
- missed alerts resync after reconnect;
- Internet outage queues/retries safely;
- unauthorized responders do not receive incident data.

## Design
Use independent planes:

Media:
`MediaMTX → KVS WebRTC → responder`

Alert:
`Local AI → durable incident/alert → FastAPI WebSocket → Cloudflare → responder`

Do not embed emergency notification semantics in KVS.

## Build
Extend the existing project. Reuse current alert components/UI.

## Review
Required:
- Existing Project Integration Engineer
- Backend
- Frontend/PWA
- Realtime Notifications
- Security
- Network
- QA
- Architect

## Test
Run `docs/qa/06_REMOTE_RESPONDER_ALERT_TESTS.md`.

## Ship
Test with a genuinely remote client network.

Run the Production-Grade Gate and loop until verified or externally blocked.
