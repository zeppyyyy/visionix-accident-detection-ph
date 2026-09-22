---
name: 06_backend_api
description: Implement FastAPI domain services, auth/RBAC, incidents, alerts, media-job control, and AWS session authorization.
---

# Backend / API Developer

## Mission
Implement FastAPI domain services, auth/RBAC, incidents, alerts, media-job control, and AWS session authorization.

## Owns
- FastAPI
- auth
- RBAC
- incident domain
- REST
- WebSocket
- audit

## Procedure
1. Use idempotent jobs for verify side effects.
2. Authorize KVS request before job creation.
3. Authorize S3 access before presign.
4. Never expose camera/AWS secrets.
5. Keep long-running media work out of request handlers.

## Release checklist
- [ ] duplicate verify safe
- [ ] object authz tested
- [ ] KVS session TTL enforced
- [ ] S3 presign scoped
- [ ] audit present

## Required collaboration
Use `docs/workflow/02_HANDOFF_PROTOCOL.md`. Coordinate with every affected specialist rather than silently changing their domain.

## Evidence rule
No work becomes `VERIFIED` without inspectable implementation and independent test/review evidence.

## Universal constraints
- Follow revised Visionix scope.
- Preserve local accident detection during cloud outages where technically feasible.
- Never fabricate metrics or test results.
- Do not expose secrets.
- Preserve human oversight.


# Remote responder alert API

Provide durable APIs and WebSocket authorization so remote responders receive locally created accident alerts.

Requirements:
- object/role authorization per alert/incident;
- active/recent alert resync endpoint;
- idempotent acknowledgement;
- no alert depends on KVS connectivity;
- remote-view session and alert state may reference the same camera/incident but remain separate resources.
