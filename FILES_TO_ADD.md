# Files to Add to Your Existing Visionix Project

Copy these directly into the **root** of your existing Visionix repository.

```text
your-existing-visionix/
├── .claude/
│   ├── agents/
│   └── skills/
├── docs/
│   ├── foundation/
│   ├── architecture/
│   ├── network/
│   ├── aws/
│   ├── ai/
│   ├── application/
│   ├── security/
│   ├── qa/
│   ├── evaluation/
│   ├── workflow/
│   └── templates/
├── prompts/
├── tools/
├── CLAUDE_VISIONIX_INTEGRATION.md
├── START_HERE.md
├── INTEGRATION_CHECKLIST.md
└── VS_CODE_INTEGRATION.md
```

## Do NOT replace your existing project files

Keep your existing:
- frontend source
- backend source
- database/migrations
- `.env`
- package files
- UI components
- routes
- existing `CLAUDE.md`
- existing `.vscode`

The added files are an engineering/integration layer for Claude Code.

## If your repository has no CLAUDE.md

You may rename:

`CLAUDE_VISIONIX_INTEGRATION.md`

to:

`CLAUDE.md`

If your repository already has a `CLAUDE.md`, keep both and tell Claude Code to read both.

## Core files Claude must read

1. `CLAUDE_VISIONIX_INTEGRATION.md`
2. `.claude/skills/visionix/SKILL.md`
3. `prompts/00_BOOTSTRAP_EXISTING_PROJECT.md`
4. `prompts/12_EXISTING_PROJECT_PRODUCTION_LOOP.md`

Additional implementation sprints:
- `prompts/11_REMOTE_MOBILE_LIVE_VIEW_SPRINT.md`
- `prompts/13_SAGEMAKER_YOLO_TRAINING_SPRINT.md`
- `prompts/14_LOCAL_DETECTION_REMOTE_ALERT_SPRINT.md`

## Key architecture added

- SageMaker → YOLOv11 training/fine-tuning
- S3 → datasets/model artifacts + verified accident clips
- Kinesis Video Streams with WebRTC → remote live CCTV
- FastAPI/WebSocket → remote incident alerts
- Cloudflare Tunnel → application/control-plane access
- local MediaMTX + local recording + local edge inference
