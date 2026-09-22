# Data Classification and Retention

## Restricted
- camera credentials;
- AWS credentials/tokens;
- signing secrets;
- DB credentials;
- Cloudflare credentials.

## Sensitive operational
- CCTV footage;
- KVS media;
- S3 incident clips;
- license plates;
- incident records;
- responder notes;
- audit records.

## Internal
- camera metadata;
- non-secret network topology;
- model metrics;
- system health.

## Public/academic
Only explicitly sanitized/approved material.

## Research retention
Testing/evaluation CCTV, plate data, and incident records:
- retain only as needed;
- delete or anonymize within 30 days after defense/final documentation unless longer academic retention is adviser-approved.

## Operational local retention
Continuous local footage:
- rolling 90 days per revised design.

## S3
Incident clip:
- lifecycle retention set by implementing agency/research policy;
- no public access.

## KVS
Retention is explicitly configured by approved operating mode.

Recommended research-preserving posture:
- `KVS_EVENT`: short bounded retention or the minimum required by the demonstration/use case.
- `KVS_ON_DEMAND`: minimal/zero-or-short retention according to approved retrieval design.
- `KVS_CONTINUOUS`: prohibited until formal research/privacy/cost approval.

Document actual KVS retention; do not leave it accidental.
