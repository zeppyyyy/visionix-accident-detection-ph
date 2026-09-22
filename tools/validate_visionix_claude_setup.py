from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]

required_files = [
    "CLAUDE.md",
    ".claude/skills/visionix/SKILL.md",
    ".claude/agents/11_realtime_notifications.md",
    ".claude/agents/14_network_engineer.md",
    ".claude/agents/20_sprint_orchestrator.md",
    ".claude/agents/21_existing_project_integration.md",
    "docs/foundation/10_EXISTING_PROJECT_INTEGRATION_RULES.md",
    "docs/application/05_UI_UX_PRESERVATION_RULES.md",
    "docs/application/06_REMOTE_RESPONDER_ALERTS.md",
    "docs/aws/08_SAGEMAKER_YOLOV11_TRAINING.md",
    "docs/aws/07_KVS_WEBRTC_REMOTE_VIEWING.md",
    "docs/architecture/10_LOCAL_DETECTION_REMOTE_NOTIFICATION.md",
    "docs/network/06_REMOTE_VIEW_NETWORK_PATH.md",
    "docs/qa/06_REMOTE_RESPONDER_ALERT_TESTS.md",
    "docs/workflow/05_SPRINT_PROCESS.md",
    "docs/workflow/06_PRODUCTION_GRADE_GATE.md",
    "prompts/00_BOOTSTRAP_EXISTING_PROJECT.md",
    "prompts/12_EXISTING_PROJECT_PRODUCTION_LOOP.md",
    "prompts/13_SAGEMAKER_YOLO_TRAINING_SPRINT.md",
    "prompts/14_LOCAL_DETECTION_REMOTE_ALERT_SPRINT.md",
    "VS_CODE_INTEGRATION.md",
    "START_HERE.md"
]

errors = [f"Missing: {rel}" for rel in required_files if not (ROOT/rel).is_file()]

agent_dir = ROOT/".claude/agents"
agents = list(agent_dir.glob("*.md"))
if len(agents) < 21:
    errors.append(f"Expected at least 21 agents, found {len(agents)}")

skill_path = ROOT/".claude/skills/visionix/SKILL.md"
if skill_path.exists():
    text = skill_path.read_text(encoding="utf-8")
    for token in [
        "Amazon SageMaker",
        "Kinesis Video Streams",
        "Local Accident Detection Must Notify Remote Responders",
        "WebSocket",
        "KEEP",
        "EXTEND",
        "THINK",
        "PLAN",
        "DESIGN",
        "BUILD",
        "REVIEW",
        "TEST",
        "SHIP"
    ]:
        if token not in text:
            errors.append(f"Skill missing concept: {token}")

if errors:
    print("VISIONIX REMOTE-ALERT PACKAGE: FAILED")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print("VISIONIX REMOTE-ALERT PACKAGE: PASSED")
print(f"Agent files: {len(agents)}")
print("Existing UI/UX preservation: enabled")
print("Training: SageMaker + YOLOv11")
print("Remote CCTV: KVS WebRTC")
print("Accident clips: S3")
print("Remote alert: local incident -> durable alert -> FastAPI WebSocket -> off-site responder")
print("Sprint: Think > Plan > Design > Build > Review > Test > Ship")
