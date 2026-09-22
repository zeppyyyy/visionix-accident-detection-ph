# YOLOv11 Detection Pipeline

## Training
- approved datasets;
- Philippine road scenes/local vehicles;
- train/val/test separation;
- augmentation documented;
- YOLOv11 fine-tuning;
- validation threshold selection;
- export to OpenVINO/ONNX;
- quantization;
- edge benchmark.

## Runtime
`MediaMTX sub-stream → sampling → preprocess → YOLOv11 → ByteTrack → temporal/context → candidate`

## Candidate
Record:
- camera;
- timestamp/window;
- model version;
- detections;
- tracks;
- confidence;
- temporal score;
- latency;
- evidence references.

## Hard negatives
Include:
- stopped vehicles;
- parking/loading;
- traffic congestion;
- abrupt braking without collision;
- occlusion;
- camera shake;
- glare/headlights;
- close vehicle overlap without accident.
