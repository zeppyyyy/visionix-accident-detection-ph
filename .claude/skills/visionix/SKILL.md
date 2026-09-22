---
name: visionix
description: Full multi-agent engineering skill for the revised Visionix vehicular accident detection system, including dedicated network engineering and AWS Kinesis Video Streams.
---

# Visionix Master Skill

## Mission

Coordinate a full development team to implement, secure, validate, deploy, and document Visionix.

The core system is:

- IP CCTV/RTSP video;
- local edge processing;
- YOLOv11 accident detection;
- multi-object tracking and temporal/context verification;
- ALPR/vehicle extraction;
- durable incident records;
- verified emergency alerts;
- 30-second incident clip extraction;
- private S3 archival;
- controlled AWS Kinesis Video Streams integration;
- web monitoring dashboard;
- responder PWA;
- formal software/hardware/technical evaluation.

## Source-of-truth order

1. approved research objectives/scope;
2. explicitly approved research changes;
3. objective/requirement traceability;
4. architecture/security/network decisions;
5. implementation;
6. convenience/preferences.

Never silently use an older research version.

## Canonical objectives

### OBJ-1 — Accident detection and incident analysis
Develop and evaluate the automated accident-detection module.

#### OBJ-1.1
- ingest four CCTV/RTSP streams in the prototype;
- architecture scalable toward fifteen;
- local edge processing;
- minimal processing latency.

#### OBJ-1.2
- YOLOv11;
- Philippine road scenes;
- local vehicle classes where training evidence supports them;
- varied environments;
- object tracking;
- temporal/contextual analysis;
- false-positive reduction.

#### OBJ-1.3
Measure:
- accuracy;
- precision;
- recall;
- F1-score;
- false-positive rate;
- processing FPS;
- detection latency.

### OBJ-2 — Incident verification + vehicle information
- ALPR;
- vehicle attributes;
- evidence;
- verification workflow;
- explicit uncertainty.

### OBJ-3 — Emergency alerting
- automatic notification after verified accident;
- realtime dashboard/PWA update;
- durable delivery status;
- retry and acknowledgement.

#### OBJ-3.1
Measure average alert transmission time/responsiveness.

#### OBJ-3.2
After verified detection:
- extract 30-second incident clip from local recording;
- upload canonical incident clip securely to private S3.

### OBJ-4
Develop web dashboard + PWA.

### OBJ-5
Support formal:
- selected ISO/IEC 25010:2023 software evaluation;
- CCTV/PoE hardware evaluation;
- objective technical performance testing.

## Additional approved implementation requirement — KVS

Visionix will also use Amazon Kinesis Video Streams.

Because the current revised research says live video is not continuously sent to cloud, the default implementation uses:

### `KVS_EVENT`
Publish a bounded event-related video window to a Kinesis video stream for cloud-side access/processing where required.

### `KVS_ON_DEMAND`
Start KVS publishing only while an authorized remote-live-view session is active, then stop.

### `KVS_CONTINUOUS`
Disabled as a research-default. Implement only if the research team formally changes the paper and approves:
- continuous cloud video transfer;
- bandwidth;
- AWS cost;
- KVS retention;
- privacy;
- DPIA;
- security;
- evaluation impact.

KVS does not replace:
- local MediaMTX;
- local recording;
- S3 30-second incident archive;
- local AI inference.

## Team

Specialist files live in `.claude/agents/`.

The orchestrator must use the smallest relevant team for each change and independent review for critical work.

### Required specialist domains
- product/research;
- architecture;
- requirements;
- UX;
- frontend/PWA;
- backend;
- CV/ML;
- ALPR;
- edge media;
- database;
- realtime notifications;
- AWS KVS/S3;
- CCTV physical hardware;
- network infrastructure;
- security/privacy;
- QA;
- performance/reliability;
- DevOps/MLOps;
- evaluation/documentation.

## Release blockers

Any of these can block release:
- unresolved objective failure;
- unverified four-camera prototype path;
- unsafe camera-network routing;
- public/uncontrolled camera exposure;
- public S3 evidence;
- KVS IAM over-permission;
- leaked AWS/camera credentials;
- broken RBAC/object authorization;
- alert duplication;
- low-confidence event shown as verified;
- missing 30-second evidence archive;
- fabricated model/performance results;
- critical/high security issue.

## Required persistent project files

Use templates under `docs/templates/`.

At minimum maintain:
- PROJECT_STATE.md
- REQUIREMENTS.md
- OBJECTIVE_TRACEABILITY.md
- DECISIONS.md
- ARCHITECTURE.md
- NETWORK_PLAN.md
- AWS_RESOURCE_INVENTORY.md
- API_CONTRACT.md
- DATABASE.md
- SECURITY_REVIEW.md
- PRIVACY_DPIA.md
- MODEL_CARD.md
- DATASET_NOTES.md
- TEST_PLAN.md
- TEST_RESULTS.md
- PERFORMANCE_REPORT.md
- UX_SPEC.md
- RELEASE_CHECKLIST.md
- CHANGELOG.md


# Mandatory Production Sprint Loop

All significant work uses:

`THINK → PLAN → DESIGN → BUILD → REVIEW → TEST → SHIP`

See `docs/workflow/05_SPRINT_PROCESS.md`.

## Loop semantics

After `SHIP`, evaluate `docs/workflow/06_PRODUCTION_GRADE_GATE.md`.

- If every applicable gate passes, mark the work `VERIFIED`.
- If a gate fails, create a defect/action and return to the earliest appropriate sprint stage.
- If an external dependency prevents progress, mark `BLOCKED` with exact owner/need.
- Never end merely because code compiled.

## Remote CCTV from phone / off-site user

Remote live-view is a first-class requirement.

### Local viewer
LAN-authorized browser:
`Browser → MediaMTX WebRTC`

### Remote viewer
Off-site authorized phone/PWA:
`Phone/PWA → Cloudflare/FastAPI for auth/control`
then:
`Edge WebRTC producer/master → AWS Kinesis Video Streams with WebRTC signaling/STUN/TURN → Phone/PWA viewer`

Rules:
- never expose camera RTSP directly to Internet;
- never put permanent AWS credentials in the PWA;
- viewer session must be authorized by Visionix backend;
- viewer session has TTL and camera scope;
- edge producer starts/stops based on configured mode/session policy;
- local detection/recording stays independent of remote viewing;
- remote viewer failure must not affect local CCTV ingest.

The AWS/Kinesis Engineer, Network Engineer, Security Engineer, Frontend Developer, Edge Video Engineer, QA Engineer, and Performance Engineer jointly own remote-view production readiness.
# Existing Project Integration Policy
Visionix already has an application. Do not behave as a greenfield generator. Before major changes, create/update the current UI pattern audit and integration matrix. The current Visionix visual design is authoritative; Apple design references are quality principles only. Default strategy: KEEP -> EXTEND -> REFACTOR -> REPLACE only with justification.

## Approved AWS/AI decisions
- Amazon SageMaker: YOLOv11 training/fine-tuning/evaluation.
- S3: approved datasets/model artifacts and verified accident clips.
- YOLOv11: detection.
- Kinesis Video Streams with WebRTC: off-site/mobile live CCTV.
- Local MediaMTX/recording/AI inference remain edge-local.
Include `21_existing_project_integration` in cross-cutting work.



# Local Accident Detection Must Notify Remote Responders

A remote responder may be watching Visionix CCTV through KVS WebRTC while the AI inference runs locally.

Required architecture:

- **Media plane:** KVS WebRTC carries live video.
- **Alert/control plane:** FastAPI + durable alert state + WebSocket through the approved remote application path carries accident notifications.

When local detection/verification reaches the alertable state:
1. persist incident;
2. create one durable logical alert;
3. fan out to authorized connected responders;
4. keep the KVS stream running;
5. allow acknowledgement;
6. resynchronize missed alerts after reconnect.

A KVS reconnect must never create a duplicate incident alert.

A responder does not need to be on the local network to receive the alert.
