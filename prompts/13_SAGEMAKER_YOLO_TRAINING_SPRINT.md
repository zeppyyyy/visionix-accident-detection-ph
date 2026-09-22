# SageMaker YOLOv11 Training Sprint

Run the mandatory sprint process to integrate Amazon SageMaker into the existing Visionix ML lifecycle.

## Think
Inspect current YOLO weights, training scripts, dataset format, model-loading code, edge runtime, AWS/S3 code, and model versioning.

## Plan
Define S3 dataset layout, SageMaker job environment, execution role, hyperparameters, outputs, evaluation, export, and promotion.

## Design
`S3 dataset -> SageMaker training -> evaluation -> S3 artifact -> ONNX/OpenVINO export -> edge benchmark -> promotion`

## Build
Adapt existing YOLO training code to SageMaker where practical; do not rewrite it unnecessarily.

## Review
CV/ML + AWS + Security + DevOps/MLOps + Research Evaluation.

## Test
Training job, reproducibility, artifact, metrics, IAM, export, and actual edge benchmark.

## Ship
Promote only a model version that passes the edge production gate.
