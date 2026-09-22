# Visionix Agent Loop

The canonical engineering loop is:

**Think → Plan → Design → Build → Review → Test → Ship**

Read `05_SPRINT_PROCESS.md` for entry/exit criteria.

After Ship, run `06_PRODUCTION_GRADE_GATE.md`.

If any applicable gate fails, return to the earliest relevant sprint stage and continue.

## Agent assignment
Each sprint has:
- Sprint Orchestrator;
- primary implementation owner;
- independent reviewer;
- QA;
- Security when applicable;
- Network when network/media/cloud path changes;
- AWS/Kinesis when AWS changes;
- Performance when realtime path changes;
- Research/Documentation when objectives/evaluation change.

## Termination
Only:
- VERIFIED + PRODUCTION_GRADE, or
- BLOCKED_EXTERNAL with exact reason.

No "done for now" status for requested production-grade work.
