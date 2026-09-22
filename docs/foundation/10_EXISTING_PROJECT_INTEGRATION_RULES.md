# Existing Project Integration Rules

Visionix development is **brownfield integration**, not a greenfield rewrite.

## Required repository audit
Before implementation, inspect the actual project and classify each subsystem:
- `KEEP_AS_IS`
- `EXTEND`
- `REFACTOR_IN_PLACE`
- `REPLACE_WITH_JUSTIFICATION`
- `MISSING`

Audit:
- frontend/routes/components/styles;
- backend/API/services;
- database/schema/migrations;
- auth/RBAC;
- CCTV/RTSP/media;
- AI/YOLO/ALPR;
- AWS integrations;
- tests/CI/CD/deployment/observability.

## Default strategy
Prefer in this order:
1. keep working code;
2. extend existing code;
3. refactor only affected boundaries;
4. replace only when correctness, security, performance, or required functionality makes replacement necessary.

## Compatibility
Preserve existing routes, API contracts, role names, database records, and environment-variable names where practical. Any breaking change requires a migration plan, tests, changelog entry, and rollback approach.

## No duplicate systems
New AWS capabilities must connect to the existing Visionix domains:
- existing camera domain -> Kinesis Video Streams remote-view integration;
- existing verified incident/evidence domain -> S3 clip archival;
- existing auth/RBAC -> KVS viewer authorization;
- existing ML lifecycle -> SageMaker training/version promotion.
