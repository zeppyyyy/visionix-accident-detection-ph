# AWS KVS Implementation

Act as AWS Cloud & Kinesis Engineer with Architect, Network, and Security reviewers.

Confirm selected KVS mode.

Implement:
- stream/resource configuration;
- producer bridge;
- IAM;
- KMS/SSE;
- start/stop/session control;
- logging/metrics;
- failure behavior;
- retention;
- application authorization.

Do not introduce continuous KVS if RC-001 is not approved.

Test:
- authorized producer;
- denied unauthorized principal;
- Internet outage;
- producer restart;
- session expiry;
- local pipeline unaffected.
