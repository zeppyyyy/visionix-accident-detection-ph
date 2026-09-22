# Canonical Research Objectives

## General objective

Design, develop, and evaluate an AI-driven vehicular accident detection system using realtime CCTV surveillance, computer vision, and a hybrid edge–cloud architecture to enable rapid incident detection, accurate information extraction, and efficient emergency-response coordination.

## OBJ-1 — Automated vehicular accident detection and incident analysis

### OBJ-1.1 — Realtime multi-camera pipeline
- four prototype CCTV/RTSP feeds;
- scalable architecture toward fifteen;
- local edge processing;
- minimal processing latency.

### OBJ-1.2 — YOLOv11 + contextual detection
- YOLOv11-based model;
- fine-tuned for Philippine road scenes;
- local vehicle classes such as jeepneys, tricycles, UV Express vans, motorcycles, and e-bikes where the dataset supports them;
- varied environmental conditions;
- object tracking;
- temporal contextual analysis;
- reduced false positives.

### OBJ-1.3 — Required detection metrics
- accuracy;
- precision;
- recall;
- F1-score;
- false-positive rate;
- processing frame rate;
- detection latency.

## OBJ-2 — Incident verification and vehicle information
- incident verification;
- ALPR;
- vehicle attribute analysis.

## OBJ-3 — Emergency alerting
Generate/transmit realtime notifications after verified detection.

### OBJ-3.1
Measure average alert transmission time/responsiveness.

### OBJ-3.2
Automatically:
- extract a 30-second verified-incident clip;
- upload it securely to cloud storage.

## OBJ-4 — Dashboard and PWA
Develop:
- web monitoring dashboard;
- PWA for administrators/emergency responders according to RBAC.

## OBJ-5 — Evaluation
Evaluate:
- selected ISO/IEC 25010:2023 software characteristics;
- CCTV/PoE hardware;
- objective technical performance.
