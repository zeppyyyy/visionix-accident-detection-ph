# Production-Grade Gate

A work item can be declared production-grade only if every applicable section passes.

## Functional
- acceptance criteria pass;
- no critical placeholder/mock in production path;
- error states handled;
- correct role behavior.

## Research
- objective/requirement traceability updated;
- no unsupported research claim;
- research change control updated when needed.

## Architecture
- approved design implemented;
- no hidden dependency/circular failure;
- durable state is authoritative.

## Code quality
- lint/type/build passes;
- code is maintainable;
- configuration is externalized;
- migrations are valid.

## Security/privacy
- auth/RBAC/object authorization;
- no exposed secrets;
- no critical/high findings;
- sensitive data/retention correct;
- DPIA impact updated.

## Network
- required routes work;
- prohibited routes are blocked;
- camera isolation verified;
- bandwidth tested;
- DNS/NTP healthy;
- public exposure reviewed.

## AWS
- IAM least privilege reviewed;
- KVS/S3/KMS configured;
- retention documented;
- retry/failure behavior;
- cost guardrails where relevant.

## Reliability
- restart/reconnect;
- duplicate/idempotency;
- dependency outage;
- stale state;
- disk/network/cloud failure as applicable.

## Performance
- workload measured;
- latency/FPS/bandwidth acceptable for documented environment;
- no unverified capacity claim.

## Observability
- structured logs;
- health;
- critical metrics;
- failures diagnosable;
- no secrets in telemetry.

## UX/accessibility
- loading/error/offline/degraded states;
- mobile;
- keyboard/assistive basics;
- no misleading AI state.

## Deployment
- target environment configured;
- smoke test passes;
- rollback documented/testable;
- release/version recorded.

## Documentation
- setup;
- architecture;
- API;
- network;
- AWS;
- security;
- tests;
- limitations;
are current.

## Final status
- `PRODUCTION_GRADE`
- `NOT_PRODUCTION_GRADE`
- `BLOCKED_EXTERNAL`
