# Local Detection → Remote Responder Notification Architecture

## Goal

Visionix performs accident detection locally at the edge, but authorized responders may be physically far away and watching CCTV through AWS Kinesis Video Streams with WebRTC.

When a local accident is detected and reaches the configured notification state, those remote responders must receive the incident notification immediately without interrupting the stream.

## Separation of responsibilities

### Media plane
Used only for live video:

`Camera → MediaMTX → Edge KVS WebRTC producer/master → AWS Kinesis Video Streams with WebRTC → remote phone/browser`

### Application / alert plane
Used for incident state and notifications:

`Local AI → Incident Service → PostgreSQL → Alert Worker → FastAPI WebSocket → Cloudflare Tunnel → remote PWA/browser`

These paths must remain independent.

A KVS reconnect must not recreate a logical accident alert.
A WebSocket reconnect must not restart the KVS media session unnecessarily.

## End-to-end flow

```text
IP CCTV
   |
   v
MediaMTX
   |
   +-----------------------> KVS WebRTC ----------------------+
   |                                                        |
   v                                                        v
YOLOv11 + Tracker + Context                          Remote Responder
   |                                                        |
   v                                                        |
Accident candidate                                           |
   |                                                        |
verification / policy threshold                              |
   v                                                        |
Verified / alertable incident                                |
   |                                                        |
   v                                                        |
PostgreSQL durable incident                                  |
   |                                                        |
   v                                                        |
Durable alert/outbox                                         |
   |                                                        |
   v                                                        |
Alert Worker                                                 |
   |                                                        |
   v                                                        |
FastAPI WebSocket                                            |
   |                                                        |
   v                                                        |
Cloudflare Tunnel                                            |
   |                                                        |
   +-------------------------------------------------------->+
                                                            |
                                                  In-app alert overlay
                                                            |
                                                            v
                                                   Open incident /
                                                   open affected stream /
                                                   acknowledge
```

## Why the alert does not travel inside KVS

KVS WebRTC is the live-video transport.

Incident notifications need:
- durable state;
- acknowledgement;
- retries;
- deduplication;
- authorization;
- resynchronization after reconnect.

Those are application-domain responsibilities and belong in the Visionix backend/WebSocket path.

## Alert states

Recommended logical incident alert state:

`pending → sending → delivered → acknowledged → responding → resolved`

Delivery attempts may retry, but the logical alert has one stable ID tied to the incident.

## Remote responder behavior

If a responder is already watching the affected camera:
- keep video playing;
- show an in-context alert;
- optionally emphasize the affected feed using existing UI patterns;
- provide `Open Incident` and `Acknowledge`.

If a responder is watching another camera:
- show a non-blocking but prominent alert;
- allow jump-to-incident/jump-to-camera.

If the responder is disconnected:
- keep alert durable;
- on reconnect, resynchronize unacknowledged/recent incident state.

## Local resilience

If Internet is down:
- local detection continues;
- incident persists locally;
- alert remains pending/queued;
- remote delivery resumes when connectivity returns.

Do not discard local alerts because a responder is temporarily unreachable.
