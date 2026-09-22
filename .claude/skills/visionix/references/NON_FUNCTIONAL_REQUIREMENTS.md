# Non-Functional Requirements

## Performance
- **NFR-PERF-001** Four-camera prototype must be benchmarked.
- **NFR-PERF-002** Processed FPS is measured separately from camera source FPS.
- **NFR-PERF-003** Detection latency definition is documented.
- **NFR-PERF-004** Alert transmission time is measurable.
- **NFR-PERF-005** Clip extraction time is measurable.
- **NFR-PERF-006** S3 upload and KVS publish performance is observable.
- **NFR-PERF-007** Network bandwidth is measured, not guessed.

## Reliability
- **NFR-REL-001** Camera reconnect.
- **NFR-REL-002** Media service restart recovery.
- **NFR-REL-003** Upload/publish retry where safe.
- **NFR-REL-004** Idempotent alert/S3 side effects.
- **NFR-REL-005** Internet loss does not unnecessarily stop local video inference/recording.
- **NFR-REL-006** Stale/degraded state is visible.
- **NFR-REL-007** Local disk capacity alarms before recording failure.

## Network
- **NFR-NET-001** Camera network has no unrestricted Internet route.
- **NFR-NET-002** Segmentation is implemented, not only documented.
- **NFR-NET-003** Network paths follow least privilege.
- **NFR-NET-004** AWS egress comes from approved edge/cloud producer components.
- **NFR-NET-005** Public exposure limited to approved Cloudflare/application endpoints.
- **NFR-NET-006** Network time synchronization sufficient for incident/evidence correlation.

## Security
- backend RBAC;
- object-level authorization;
- secure password/session handling;
- HTTPS/WSS;
- WebRTC transport protection;
- S3 private + encryption;
- KVS SSE/KMS;
- IAM least privilege;
- secrets management;
- audit;
- input validation;
- dependency/secret scanning.

## Privacy
- purpose limitation;
- data minimization;
- controlled evaluator access;
- research deletion/anonymization deadline;
- local rolling operational retention;
- S3 lifecycle;
- explicit KVS retention/mode;
- DPIA update for KVS.

## UX
- emergency-first hierarchy;
- accessible status;
- no color-only semantics;
- offline/network/cloud states;
- mobile responder usability;
- confirmation for critical/destructive actions.

## Safety
- candidate ≠ verified;
- unreadable plate ≠ recognized plate;
- upload/publish failure ≠ success;
- camera offline ≠ healthy;
- human oversight retained.

## Maintainability/Flexibility
Although not respondent questionnaire characteristics:
- modular services;
- data-driven camera/network config;
- versioned contracts;
- migrations;
- model/version control;
- IaC/config documentation where practical.
