# Start Here — Existing Visionix Project

You already have a Visionix application. Do not generate a replacement frontend or redesign its interface.

## Integrate
Use the installer or copy `.claude/`, `docs/`, `prompts/`, and `tools/` into the repository root.

## First Claude Code instruction
```text
Read CLAUDE.md (and CLAUDE_VISIONIX_INTEGRATION.md if present) and .claude/skills/visionix/SKILL.md.

This is my existing Visionix application. Preserve its current UI/UX design patterns and add only necessary elements.

Run prompts/00_BOOTSTRAP_EXISTING_PROJECT.md first. Create CURRENT_UI_PATTERN_AUDIT.md and EXISTING_PROJECT_INTEGRATION_MATRIX.md before major changes.

Use Amazon SageMaker for YOLOv11 training/fine-tuning/evaluation, YOLOv11 for detection, AWS Kinesis Video Streams with WebRTC for remote live CCTV, and Amazon S3 for verified accident clips and approved ML artifacts/data.

Then execute prompts/12_EXISTING_PROJECT_PRODUCTION_LOOP.md and follow Think > Plan > Design > Build > Review > Test > Ship until production-grade or externally blocked.
```


## Additional required sprint

After bootstrap, ensure Claude runs:

`prompts/14_LOCAL_DETECTION_REMOTE_ALERT_SPRINT.md`

This verifies that a locally detected accident reaches authorized responders who are physically away from the site, including responders currently watching live CCTV through KVS WebRTC.
