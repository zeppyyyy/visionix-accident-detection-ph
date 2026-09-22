# Scope, Delimitations, and Engineering Limits

## In scope
- vehicular road accidents;
- IP/RTSP CCTV;
- four-camera prototype;
- edge inference/recording;
- YOLOv11;
- tracking/temporal context;
- ALPR;
- vehicle information;
- verification;
- realtime alerts;
- 30-second S3 incident archive;
- dashboard/PWA;
- controlled Kinesis Video Streams integration;
- secure network infrastructure.

## Out of scope
- crimes;
- fires;
- natural disasters;
- facial recognition;
- non-vehicular emergencies;
- analog-only CCTV;
- permanent municipal road-camera installation.

## Camera limitations
The system can only detect visible events.

Performance depends on:
- field of view;
- blind spots;
- camera angle;
- resolution;
- lighting;
- weather;
- obstruction;
- traffic density;
- network/video quality.

## ALPR limitation
General accident visibility does not guarantee readable plate pixels.

The application must support:
- plate not visible;
- unreadable;
- partial/uncertain.

Never fabricate a plate.

## Prototype compute target
- four feeds;
- low-resolution inference sub-streams;
- ~5–10 analyzed FPS per camera target under prototype design;
- OpenVINO/ONNX optimized model;
- local full-resolution recording.

## Fifteen-camera claim
"Designed to scale to fifteen" is not the same as "tested on fifteen."

Only claim tested capacity that was actually measured.

## KVS limitation
KVS introduces:
- Internet dependency for cloud video;
- bandwidth cost;
- AWS service cost;
- IAM/KMS complexity;
- privacy implications.

Local accident detection must not depend on KVS availability.

## Human oversight
Visionix supports emergency decisions; it does not replace authorized human judgment.
