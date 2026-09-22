# Amazon SageMaker + YOLOv11 Training

## Purpose
Use Amazon SageMaker as the managed environment for Visionix YOLOv11 training/fine-tuning/evaluation while keeping production inference on the local edge.

## Training flow
```text
Approved/versioned dataset
  -> private S3 dataset prefix
  -> SageMaker Training Job
  -> YOLOv11/Ultralytics/PyTorch training
  -> validation + fixed test-set evaluation
  -> private S3 model artifact/metrics
  -> ONNX/OpenVINO export
  -> edge benchmark
  -> approved edge model version
```

## Dataset requirements
Record:
- provenance/permission;
- dataset/annotation version;
- Philippine road-scene coverage;
- local vehicle coverage;
- accident/non-accident balance;
- train/val/test split;
- duplicate/leakage audit.

Only approved data may be uploaded to S3/SageMaker.

## Suggested S3 organization
```text
s3://<ml-bucket>/
  datasets/<dataset-version>/...
  training/<job-id>/...
  models/<model-version>/source/
  models/<model-version>/exports/
  models/<model-version>/metrics/
```
Do not place license plates or personal identifiers in object keys.

## Reproducibility
Every SageMaker job records:
- code/commit;
- dependency/container version;
- instance type;
- region;
- dataset version;
- YOLOv11 base variant;
- epochs/batch/image size;
- seed/augmentations/hyperparameters;
- output artifact.

## Promotion gate
A cloud-trained model is not production-ready until:
1. training completes;
2. validation/test metrics are reviewed;
3. artifact checksum/version is recorded;
4. ONNX/OpenVINO export succeeds;
5. the actual edge hardware passes performance/reliability tests, including the four-camera prototype workload.

SageMaker GPU training speed is not evidence of edge realtime inference speed.
