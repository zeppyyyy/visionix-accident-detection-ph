# E2E Scenarios

## E2E-001 Verified accident
- accident feed;
- candidate;
- verification;
- clip;
- S3;
- alert;
- ack.

## E2E-002 False positive
- hard negative;
- rejected;
- no emergency alert;
- no canonical verified clip upload unless policy says otherwise.

## E2E-003 Internet outage
- local detection/recording continue;
- S3/KVS unavailable;
- queued/retrying visible;
- recovery succeeds.

## E2E-004 Camera loss
- one camera offline;
- others continue;
- health state changes.

## E2E-005 KVS on-demand
- authorized request;
- producer starts;
- viewer/session works according to implementation;
- TTL ends;
- producer stops;
- audit exists.

## E2E-006 Unauthorized KVS
- lower/unassigned role denied.

## E2E-007 S3 unauthorized clip
- cannot obtain valid pre-signed URL.

## E2E-008 Duplicate verified event
- one logical alert;
- one canonical clip;
- controlled KVS event publication.
