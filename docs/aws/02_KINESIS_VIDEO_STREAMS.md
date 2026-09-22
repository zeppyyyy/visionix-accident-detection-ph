# Amazon Kinesis Video Streams Integration

## Purpose

Add secure cloud video streaming without making local accident detection dependent on AWS.

## Producer source

Recommended:
- consume selected local MediaMTX output or recording pipeline;
- publish through AWS KVS Producer SDK or a supported GStreamer producer path.

The KVS producer should be its own worker/process.

## Modes

### KVS_EVENT
Trigger:
- verified incident or approved pre-verification diagnostic policy.

Behavior:
- publish bounded event media;
- stop after configured event window;
- preserve KVS fragment/session metadata.

### KVS_ON_DEMAND
Trigger:
- authorized remote-view request.

Behavior:
- validate user/camera permission;
- start producer for selected camera;
- enforce session TTL;
- stop when viewer/session expires.

### KVS_CONTINUOUS
Not allowed by default.
Requires formal research-change approval.

## Producer requirements

- use AWS-authenticated requests;
- use least-privilege IAM;
- TLS;
- KVS server-side encryption;
- bounded local buffering;
- backpressure handling;
- reconnect;
- health/metrics;
- explicit stop.

## Failure behavior

KVS failure:
- must not stop local RTSP;
- must not stop local AI;
- must not stop local recording;
- must not automatically convert S3 archive to failed;
- must surface degraded cloud-video status.

## KVS metadata

Persist only operational metadata such as:
- stream ARN/name;
- mode;
- camera;
- session/event ID;
- start/end timestamps;
- status;
- failure code;
- bytes/fragments if measured.

Do not store AWS secret keys.


## Remote phone live-view requirement

For a user who is outside the Visionix LAN, use **Kinesis Video Streams with WebRTC** as the preferred live-media transport.

The local edge is the media master/producer. The phone/browser is the viewer.

Visionix application authentication still happens through the normal web/API path. Do not treat possession of a KVS viewer credential as sufficient business authorization.

### Required remote-view flow
- Visionix backend validates user and camera.
- Backend creates bounded remote-view session.
- Edge starts/reuses the camera's WebRTC master.
- Viewer receives only short-lived scoped configuration/credentials.
- Viewer connects through KVS signaling.
- WebRTC negotiates ICE/STUN/TURN.
- Session expires/stops automatically.

See `07_KVS_WEBRTC_REMOTE_VIEWING.md`.
