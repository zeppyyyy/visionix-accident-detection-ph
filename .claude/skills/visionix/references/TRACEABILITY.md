# Objective Traceability Matrix

| Objective | Requirements | Implementation evidence | Verification evidence | Status |
|---|---|---|---|---|
| OBJ-1.1 Multi-camera | FR-CAM, FR-MEDIA, FR-NET | four-stream ingest/record/inference | sustained 4-camera benchmark + reconnect | NOT_STARTED |
| OBJ-1.2 YOLO/context | FR-AI | YOLOv11 + tracker + temporal logic | fixed test-set scenario metrics | NOT_STARTED |
| OBJ-1.3 Metrics | FR-EVAL + performance | evaluation scripts | accuracy, precision, recall, F1, FPR, FPS, latency | NOT_STARTED |
| OBJ-2 Verification/ALPR | FR-INC, FR-ALPR | verification + ALPR/vehicle evidence | workflow + unreadable + auth tests | NOT_STARTED |
| OBJ-3 Alerts | FR-ALT | durable alert/realtime/ack | delivery latency, retry, duplicate tests | NOT_STARTED |
| OBJ-3.2 Cloud clip | FR-MEDIA-006, FR-S3 | 30-sec extraction + S3 | duration/security/retry evidence | NOT_STARTED |
| OBJ-4 Dashboard/PWA | FR-WEB, FR-PWA | approved apps | E2E, accessibility, reconnect | NOT_STARTED |
| OBJ-5 Evaluation | FR-EVAL | evaluation support | questionnaire/technical evidence package | NOT_STARTED |

## Cross-cutting implementation requirement: KVS

KVS is an implementation requirement, not a new research objective unless the paper is formally amended.

Trace it to:
- OBJ-3.2 where used for event video;
- OBJ-4 where used for authorized remote media access;
- NFR performance/security/privacy/network requirements.

KVS must not be used to falsely imply a changed research objective.
