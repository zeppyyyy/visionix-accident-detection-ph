# Component Responsibilities

## MediaMTX
- pull/receive RTSP;
- expose local media paths;
- feed inference;
- feed recording;
- local WebRTC live view.

## Vision Worker
- sample frames;
- preprocess;
- YOLOv11;
- tracker;
- temporal context;
- candidate event.

## Incident Service
- candidate persistence;
- verification;
- state transitions;
- vehicle/evidence associations;
- domain events.

## ALPR Worker
- best-frame selection;
- plate detection/OCR;
- vehicle attributes.

## Recording/Clip Worker
- continuous segmented recording;
- event clip window calculation;
- 30-second extraction/remux;
- checksum.

## Alert Worker
- durable alert;
- fan-out;
- retry;
- acknowledgement timestamps.

## KVS Producer Bridge
- consume selected MediaMTX/recording source;
- start/stop according to KVS mode;
- publish to KVS;
- report health/bytes/latency;
- never become required for local detection.

## S3 Worker
- canonical clip upload;
- server-side encryption;
- retry;
- metadata;
- authorized retrieval support.

## FastAPI
- auth;
- RBAC;
- CRUD/domain actions;
- KVS session request authorization;
- S3 presigned retrieval authorization;
- WebSocket app events.

## PostgreSQL
Durable operational/application state.

## Network
- segmentation;
- routes;
- firewall;
- DNS/NTP;
- bandwidth;
- monitoring.
