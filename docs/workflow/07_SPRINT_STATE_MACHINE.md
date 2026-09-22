# Sprint State Machine

```text
THINK
  |
  v
PLAN
  |
  v
DESIGN
  |
  v
BUILD
  |
  v
REVIEW
  |
  v
TEST
  |
  v
SHIP
  |
  v
PRODUCTION_GRADE_GATE
  |
  +---- PASS ----> VERIFIED
  |
  +---- FAIL ----> earliest appropriate stage
  |
  +---- EXTERNAL BLOCKER ----> BLOCKED
```

## Defect routing

| Defect | Return to |
|---|---|
| requirement misunderstanding | THINK |
| missing dependency/owner | PLAN |
| API/data/network/AWS design flaw | DESIGN |
| code bug | BUILD |
| reviewer finds issue | BUILD/DESIGN |
| test fails | BUILD/DESIGN |
| deployment/environment issue | PLAN/BUILD/SHIP |
| production smoke regression | THINK or relevant earliest stage |

## No endless churn

The loop is disciplined, not random:
- preserve passing evidence;
- reopen only affected gates unless systemic change invalidates earlier evidence;
- document regression impact.
