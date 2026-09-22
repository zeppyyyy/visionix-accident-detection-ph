# Full E2E QA

Run:
RTSP → MediaMTX → AI → candidate → verify → incident → 30-sec clip → S3 → alert → PWA ack.

Then test KVS selected mode separately.

Include:
- Internet outage;
- camera outage;
- AWS denied;
- duplicate event;
- unauthorized user;
- reconnect.
