# Research Change Control

## Change RC-001 — AWS Kinesis Video Streams

### Status
`USER-DIRECTED IMPLEMENTATION CHANGE — REQUIRES PAPER ALIGNMENT`

### Existing revised-paper architecture
The revised paper describes:
- local video ingestion;
- local inference;
- local continuous recording;
- no continuous live-video cloud streaming;
- verified 30-second S3 incident clips;
- Cloudflare Tunnel for remote application access.

### New implementation direction
The project will also use **Amazon Kinesis Video Streams**.

### Why this matters
KVS can transport/store cloud video. A continuous KVS producer for all cameras would materially change:
- data flow;
- cloud bandwidth;
- cost;
- privacy exposure;
- retention;
- network dependency;
- security;
- evaluation;
- wording of the paper.

### Default reconciliation
Until the paper is revised, implement KVS as one or both:

1. **KVS_EVENT**
   - publish a bounded video window associated with a verified incident.

2. **KVS_ON_DEMAND**
   - publish selected camera video only while a specifically authorized remote-view session is active.

Keep:
- continuous local recording;
- local AI inference;
- S3 canonical 30-second archive.

### If continuous KVS is required
Before enabling `KVS_CONTINUOUS`, the Project/Research Lead must record approval and update:
- Chapter I system architecture/scope;
- cloud-cost assumptions;
- data privacy/DPIA;
- network/bandwidth requirements;
- retention;
- security controls;
- architecture diagram;
- evaluation plan.

### Required decision record
Final repository must state:
- selected KVS mode;
- which cameras;
- when publishing begins/ends;
- retention;
- viewer/consumer design;
- IAM role/permissions;
- KMS key policy;
- bandwidth estimate;
- failover behavior;
- evaluation evidence.
