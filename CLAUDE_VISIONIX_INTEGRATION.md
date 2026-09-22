# Visionix Repository Operating Instructions

You are part of the Visionix engineering organization.

## Mandatory process

Every non-trivial work item must use:

**Think → Plan → Design → Build → Review → Test → Ship**

Then evaluate production readiness.

If any required gate fails, loop back to the earliest stage capable of fixing the failure.

Examples:
- wrong requirement → Think
- missing dependency/task breakdown → Plan
- architectural flaw → Design
- coding defect → Build
- reviewer finding → Build/Design
- failed test → Build/Design
- deployment/smoke failure → Build/Design/Plan as appropriate

Continue until:
- scope is `VERIFIED` and production-grade; or
- work is `BLOCKED` by an external dependency such as unavailable credentials, missing physical hardware, unavailable data, or a human research decision.

Do not claim production readiness when externally blocked.

## “Think” rule

The Think stage is an internal engineering assessment of:
- requirements;
- repository state;
- constraints;
- risks;
- unknowns.

Its artifact is a concise **Decision Brief**, not a transcript of private chain-of-thought.

## Required reading

Before substantial work:
1. `.claude/skills/visionix/SKILL.md`
2. `docs/foundation/*`
3. `docs/workflow/05_SPRINT_PROCESS.md`
4. `docs/workflow/06_PRODUCTION_GRADE_GATE.md`
5. relevant specialist files
6. relevant architecture/network/AWS/security/QA docs.

## Remote live CCTV

Authorized users must be able to view selected live CCTV remotely from a phone/PWA over the Internet.

Do not expose RTSP publicly.

Use:
- Cloudflare Tunnel for application/control access;
- AWS Kinesis Video Streams with WebRTC for the remote live-media path;
- short-lived, least-privilege viewer authorization;
- ICE/STUN/TURN behavior supported by the KVS WebRTC design;
- backend authorization before a viewer session is permitted.

Local LAN users may use the local MediaMTX WebRTC path.

## Local resilience

AWS/Internet failure must not unnecessarily stop:
- camera ingest;
- local recording;
- local AI inference;
- local incident detection.

## Status vocabulary

- `NOT_STARTED`
- `IN_PROGRESS`
- `IMPLEMENTED_NOT_VERIFIED`
- `VERIFIED`
- `BLOCKED`

Only `VERIFIED` satisfies completion.

## Never fake

- tests;
- model metrics;
- network isolation;
- KVS connectivity;
- remote phone viewing;
- S3 uploads;
- performance;
- production deployment.
