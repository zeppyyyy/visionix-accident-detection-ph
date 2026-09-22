# Backend Domain Rules

## Verification
Only approved role/policy can mark incident verified.

## Side effects
Verified incident may trigger:
- S3 clip extraction/upload;
- alert;
- optional KVS event publication.

Use an outbox/job/idempotent workflow to avoid duplicate side effects.

## KVS session
Backend validates:
- requester role;
- camera permission;
- mode allowed;
- current concurrency/cost guardrail;
- session TTL.

Then creates a durable session/job, not direct untracked shell action.

## S3 access
Backend authorizes incident then creates short-lived pre-signed URL.

## Network health
Backend may expose sanitized health but never:
- camera password;
- AWS key;
- private management URL.


## Local detection to remote responder notification

When a local detection becomes alertable:

1. persist/update the incident transactionally;
2. create one durable logical alert/outbox record;
3. commit durable state;
4. asynchronously fan out realtime events to authorized remote responders;
5. record delivery attempts;
6. accept responder acknowledgement idempotently.

Never emit the only copy of an emergency alert solely from in-memory inference code.

KVS remote viewing is not the notification system.
Use the application realtime channel for alerts and KVS only for video.
