# Threat Model

## Assets
- CCTV;
- plate data;
- incident records;
- AWS resources;
- network topology;
- credentials;
- emergency alert integrity.

## Attack surfaces
- camera web/RTSP;
- switch/router;
- edge OS;
- MediaMTX;
- FastAPI;
- WebSocket;
- WebRTC;
- PostgreSQL;
- KVS producer;
- AWS IAM;
- S3;
- Cloudflare Tunnel;
- PWA/browser.

## Threats
- default/weak camera password;
- lateral movement from camera VLAN;
- exposed RTSP;
- public S3;
- over-permissive IAM;
- KVS unauthorized publish/view;
- stolen AWS key;
- IDOR clip access;
- alert replay/duplication;
- XSS;
- injection;
- WebSocket subscription bypass;
- tunnel misrouting;
- disk exhaustion;
- DoS from too many KVS sessions.

## Required mitigations
Mapped in security baseline and tests.
