# Mandatory Sprint Process

Every meaningful Visionix work item follows exactly:

# Think → Plan → Design → Build → Review → Test → Ship

The process is iterative. `Ship` is not the end unless production-grade gates pass.

## 1. THINK

### Goal
Understand before acting.

Inspect:
- user request;
- revised research;
- project state;
- existing code;
- dependencies;
- architecture;
- security/privacy;
- network;
- AWS;
- open defects;
- previous test results.

### Output
A concise `Decision Brief`:
- problem;
- objective/requirement IDs;
- known facts;
- unknowns;
- risks;
- dependencies;
- recommended direction.

Do not expose private chain-of-thought. Record decisions and rationale only.

### Exit
The team understands what success means and what must be investigated.

---

## 2. PLAN

### Goal
Create an executable sprint.

Define:
- sprint goal;
- scope;
- non-goals;
- primary agent;
- supporting agents;
- tasks;
- dependency order;
- acceptance criteria;
- tests;
- rollout/rollback;
- evidence needed.

### Output
Update:
- `SPRINT_STATE.md`
- `SPRINT_BACKLOG.md`
- requirement/traceability entries.

### Exit
Every task has an owner and observable acceptance criteria.

---

## 3. DESIGN

### Goal
Make critical decisions before code.

Design only what the work needs:
- UX flow;
- API/event contract;
- DB changes;
- AI behavior;
- media path;
- network path;
- AWS resources;
- IAM;
- failure behavior;
- observability;
- migrations.

### Required reviewers
Depending on change:
- Architect;
- UI/UX;
- Network;
- AWS;
- Security;
- DB;
- ML.

### Output
- ADR/design update;
- diagrams/contracts;
- security/network/AWS impact.

### Exit
No unresolved critical design contradiction remains.

---

## 4. BUILD

### Goal
Implement the smallest production-quality coherent slice.

Rules:
- no fake integrations;
- no hard-coded secrets;
- no production TODO that invalidates acceptance;
- add migrations/config;
- add instrumentation;
- add tests while implementing.

### Exit
Implementation is complete enough for independent review.

---

## 5. REVIEW

### Goal
Have agents who did not implement the work challenge it.

Mandatory:
- code review;
- requirement review;
- security review when applicable.

Additional:
- network review;
- AWS/IAM review;
- UX review;
- ML review;
- DB review.

### Questions
- Is it correct?
- Is it traceable?
- What fails?
- Can authorization be bypassed?
- Is it observable?
- Is it recoverable?
- Is it unnecessarily complex?
- Does it contradict research?

### Exit
No unresolved review finding that should block formal testing.

---

## 6. TEST

### Goal
Prove behavior.

Run applicable:
- unit;
- component;
- integration;
- E2E;
- AI evaluation;
- network;
- AWS;
- security;
- accessibility;
- performance;
- failure/recovery.

A test not run is `NOT_RUN`.

### Exit
All acceptance tests pass or defects are returned to earlier sprint stage.

---

## 7. SHIP

### Goal
Promote the verified increment to the target environment safely.

Before shipment:
- version/tag;
- migrations;
- environment config;
- secrets;
- backup;
- rollback;
- release notes;
- health checks.

After shipment:
- smoke tests;
- logs/metrics;
- critical workflow;
- security/network health;
- remote mobile view when affected.

### Output
`SHIP_REPORT.md`

### Exit
Run the Production Grade Gate.

---

# LOOP

If Production Grade Gate fails:

- requirement failure → THINK
- planning/dependency failure → PLAN
- architecture/security/network design failure → DESIGN
- implementation defect → BUILD
- unresolved reviewer finding → REVIEW after fix
- test failure → BUILD/DESIGN then TEST
- deployment failure → BUILD/DESIGN/PLAN, then SHIP again

Continue until:
`VERIFIED + PRODUCTION_GRADE`

or:
`BLOCKED` with:
- exact dependency;
- evidence;
- human owner;
- next action.

Never lower the gate simply to terminate the loop.
