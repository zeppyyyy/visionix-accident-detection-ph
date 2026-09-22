# Existing Visionix Production Loop

Use **Think -> Plan -> Design -> Build -> Review -> Test -> Ship** and loop until production-grade.

## Think
Inspect existing implementation before every major change. Default decisions: KEEP or EXTEND.

## Plan
Preserve current routes, database, UI patterns, and services where practical.

## Design
For UI changes, follow `CURRENT_UI_PATTERN_AUDIT.md` exactly.

Target technology decisions:
- Amazon SageMaker: YOLOv11 training/fine-tuning/evaluation;
- YOLOv11: accident/object detection;
- Kinesis Video Streams with WebRTC: secure off-site phone/browser CCTV;
- S3: verified 30-second accident clips and approved ML datasets/model artifacts;
- MediaMTX/local storage/local edge inference: remain local-first.

## Build
Modify actual existing code. Do not scaffold a replacement frontend/backend unless that subsystem is genuinely missing.

## Review
Include Existing Project Integration Engineer plus relevant domain, QA, Security, Network, AWS, ML, and UX reviewers.

## Test
Regression-test existing behavior plus the new feature.

## Ship
Use the current deployment flow where viable. Run the Production-Grade Gate. If it fails, loop back.
