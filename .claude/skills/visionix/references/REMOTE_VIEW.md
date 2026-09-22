# Remote Mobile Live-View Architecture

## Requirement

An authorized user can be outside the CCTV site's network—potentially on mobile data or a remote Wi-Fi connection—and open a permitted live CCTV feed from the Visionix PWA.

## Separation of control and media

### Control plane
```text
Phone/PWA
   |
 HTTPS
   v
Cloudflare Edge/Tunnel
   |
   v
Visionix Web + FastAPI
   |
   +--> authenticate
   +--> RBAC/object authorization
   +--> choose camera
   +--> create remote-view session
   +--> return short-lived viewer configuration
```

### Media plane
```text
Camera RTSP
   |
   v
MediaMTX
   |
 selected camera source
   v
Edge KVS WebRTC Master / Producer
   |
   | secure signaling / WebRTC connectivity
   v
AWS Kinesis Video Streams with WebRTC
   |
 ICE / STUN / TURN as negotiated
   v
Remote Phone/PWA WebRTC Viewer
```

## Why the phone never uses RTSP

RTSP should remain internal. Publicly exposing RTSP:
- increases attack surface;
- complicates NAT/mobile access;
- may transmit credentials unsafely;
- bypasses Visionix authorization/audit controls.

## Session flow

1. User signs into Visionix.
2. PWA requests `view camera X remotely`.
3. FastAPI checks:
   - authenticated user;
   - role;
   - object/camera permission;
   - concurrency/cost guardrail;
   - camera/edge availability.
4. Backend creates a remote-view session with:
   - UUID;
   - camera ID;
   - user ID;
   - TTL;
   - KVS signaling-channel reference;
   - state.
5. Edge producer is instructed to start/reuse the selected camera master session.
6. Backend provides the viewer only the minimum temporary authorization/configuration.
7. PWA connects as KVS WebRTC viewer.
8. WebRTC negotiates ICE candidates.
9. Direct peer connectivity is used when possible; relay/TURN can be used when needed.
10. UI becomes LIVE only after media frames arrive.
11. TTL/user action/revocation stops viewer session.
12. Edge producer stops if no approved viewers/policy need it.

## Session states

`requested → authorized → producer_starting → signaling → connecting → live → reconnecting → stopping → stopped`

Failure:
- `denied`
- `producer_failed`
- `signaling_failed`
- `ice_failed`
- `expired`

## Local independence

If remote live view fails:
- MediaMTX remains online;
- recording remains local;
- YOLOv11 remains local;
- incident detection continues.

Remote view is operationally useful but not a dependency of accident detection.
