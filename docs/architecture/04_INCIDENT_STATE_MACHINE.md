# Incident State Machine

## Core incident
`candidate → needs_review → verified → responding → resolved`

Alternative:
`candidate/needs_review → rejected_false_positive`

## Alert sub-state
`pending → sending → sent → acknowledged`
with:
`retrying` / `failed`

## S3 clip sub-state
`not_required → extraction_pending → extracting → local_ready → upload_pending → uploading → uploaded`
with:
`extraction_failed` / `upload_retrying` / `upload_failed`

## KVS sub-state
Depends on selected mode:

### Event
`not_started → event_publish_pending → publishing → completed`
or `retrying/failed`

### On-demand
`idle → session_authorized → starting → publishing → stopping → idle`

### Continuous
Must not be enabled without RC-001 approval.

## Transition evidence
Store:
- actor/system source;
- old/new state;
- UTC timestamp;
- correlation ID;
- reason;
- idempotency key;
- failure code when applicable.
