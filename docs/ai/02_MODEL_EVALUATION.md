# Model Evaluation

## Confusion matrix
TP / TN / FP / FN.

## Metrics
- Accuracy
- Precision
- Recall
- F1
- False-positive rate
- Processing FPS
- Detection latency

## Scenario dimensions
- daylight/night;
- glare;
- occlusion;
- rain/weather where data exists;
- camera angle;
- traffic density;
- accident type where labelled;
- local vehicle classes.

## Runtime metadata
- commit;
- model;
- model checksum;
- OpenVINO/ONNX;
- precision/quantization;
- input size;
- sampled FPS;
- stream count;
- edge CPU/iGPU/RAM.

No aggregate metric without test-set definition.
