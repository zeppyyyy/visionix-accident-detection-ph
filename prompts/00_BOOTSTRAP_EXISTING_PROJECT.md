# Bootstrap Existing Visionix Project

Act as the Sprint Orchestrator, Existing Project Integration Engineer, Architect, Requirements Engineer, and UI/UX Designer.

**Do not generate a new application.**

## THINK
Inspect the actual repository.

### Repository map
Identify frontend, backend, AI, database, media, infrastructure, tests, deployment, and current AWS integrations.

### UI/UX audit
Inspect the actual layout, navigation, components, theme/Tailwind, colors, typography, spacing, modals, tables, buttons, forms, icons, status patterns, and responsive behavior.

Create `CURRENT_UI_PATTERN_AUDIT.md`.

### Integration matrix
For each subsystem mark:
- KEEP_AS_IS
- EXTEND
- REFACTOR_IN_PLACE
- REPLACE_WITH_JUSTIFICATION
- MISSING

Create `EXISTING_PROJECT_INTEGRATION_MATRIX.md`.

Cover auth/RBAC, cameras, RTSP/MediaMTX, recording, incidents, alerts, PWA, PostgreSQL, YOLO, ALPR, KVS, S3, SageMaker, Cloudflare, testing, CI/CD.

### Gap analysis
Map gaps to requirement IDs.

### Architecture integration
Explain how KVS, S3, SageMaker, YOLOv11, and remote mobile viewing attach to the current implementation without creating parallel duplicate applications.

## PLAN
Create a prioritized sprint backlog. Do not rebuild working subsystems for stylistic preference.
