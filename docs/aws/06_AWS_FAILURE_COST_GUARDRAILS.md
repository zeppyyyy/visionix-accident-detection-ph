# AWS Failure and Cost Guardrails

## KVS cost/bandwidth controls
- default to event/on-demand publishing;
- session TTL;
- camera allowlist;
- max concurrent cloud streams;
- bitrate cap/profile;
- retention explicitly configured;
- metrics/alarms if adopted.

## S3 cost controls
- 30-second verified clips only;
- lifecycle expiry;
- avoid duplicate uploads through idempotency.

## Failure
- bounded retry/backoff;
- dead-letter/manual review after repeated failure;
- do not loop infinitely at high bandwidth;
- preserve local evidence while required.

## Account safety
- AWS budgets/alerts recommended;
- tag resources:
  - project=visionix
  - environment
  - owner
  - purpose
