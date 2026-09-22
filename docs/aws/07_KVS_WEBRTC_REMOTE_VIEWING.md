# Kinesis Video Streams with WebRTC — Remote Viewing

## Purpose

Use Amazon Kinesis Video Streams with WebRTC to let an authorized remote browser/phone receive a live camera stream without exposing camera RTSP to the public Internet.

## Roles

### Master / producer
Runs at the Visionix edge.

Responsibilities:
- receive approved MediaMTX camera source;
- encode/pass supported WebRTC media;
- connect to the KVS signaling channel as master;
- exchange SDP/ICE signaling;
- send live video;
- stop when policy says no viewers/session.

### Viewer
Runs in the Visionix web/PWA.

Responsibilities:
- authenticate through Visionix;
- obtain temporary scoped viewer authorization;
- connect as viewer;
- establish WebRTC;
- render remote video;
- report state to UI.

## Signaling channels

Recommended mapping options:
- one signaling channel per camera; or
- a bounded pool mapped explicitly to camera sessions.

Prefer one-per-camera for operational clarity unless AWS/resource constraints justify another design.

Store channel ARN/name as non-secret configuration.

## ICE/STUN/TURN

WebRTC connection setup:
1. obtain KVS signaling endpoints;
2. connect signaling;
3. exchange SDP offer/answer;
4. gather/exchange ICE candidates;
5. attempt network connectivity;
6. use STUN-derived candidates when possible;
7. use TURN relay when direct connectivity cannot be established.

This is what enables a viewer on a distant/mobile network to receive the live stream without direct access to the camera LAN.

## Authentication

Never place permanent AWS access keys in the PWA.

Approved patterns:
- Amazon Cognito temporary credentials scoped for viewer operations; or
- backend-controlled AWS STS temporary credentials scoped to the specific signaling-channel access pattern.

The chosen implementation must be reviewed by Security.

## Session control

Visionix backend remains the business authorization layer.

A valid AWS viewer credential is not enough; the application must ensure the user is authorized for that camera.

Session includes:
- user;
- camera;
- signaling channel;
- TTL;
- state;
- created/expires timestamps.

## Media profile

Use a phone-appropriate stream.

Do not automatically send the high-bitrate recording stream.

Validate:
- codec compatibility;
- resolution;
- bitrate;
- FPS;
- orientation/display behavior.

## Production tests

- remote Wi-Fi viewer;
- cellular viewer if available;
- viewer behind NAT;
- TURN-required scenario where feasible;
- camera offline;
- edge producer restart;
- AWS signaling unavailable;
- viewer credential expiry;
- unauthorized viewer;
- simultaneous-viewer policy;
- session TTL cleanup.
