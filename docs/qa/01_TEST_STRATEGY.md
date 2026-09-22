# Test Strategy

Test layers:
- unit;
- component;
- API;
- DB;
- media;
- AI;
- ALPR;
- KVS;
- S3;
- network;
- E2E;
- security;
- performance;
- PWA/accessibility.

Critical workflow:
`4 RTSP → MediaMTX → YOLO/context → verify → 30-sec clip → S3 → alert → PWA ack`

KVS workflow is tested separately:
- event mode;
- on-demand mode;
- outage;
- auth.
