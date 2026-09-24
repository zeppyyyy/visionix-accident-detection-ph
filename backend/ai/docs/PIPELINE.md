# Visionix AI Pipeline — Accident Classifier

End-to-end documentation for the CNN-based accident classification pipeline:
dataset acquisition → preprocessing → training → evaluation → deployment.

---

## Architecture

```
Camera (RTSP/HTTP)
    ↓
StreamHandler  →  DetectionManager
                      ↓
                  VehicleDetector (YOLOv8n)
                      ↓
                  CollisionAnalyzer (heuristic proximity + motion)
                      ↓ collision_bbox + heuristic_confidence
                  AccidentClassifier
                  ├─ [model present]  CNNAccidentClassifier
                  │     └─ EfficientNetB0 / MobileNetV2
                  │           frame crop  →  accident probability
                  │           blend: 65% CNN + 35% heuristic
                  └─ [no model]  threshold gate only
                      ↓ "confirmed" | "pending" | None
                  EventLogger → DB + snapshot + clip
```

Two-stage design:
1. **YOLOv8n** detects vehicles in real time (~15–30 ms/frame on CPU).
2. **CollisionAnalyzer** applies geometry + motion heuristics to flag candidates.
3. **CNNAccidentClassifier** validates each candidate with a trained EfficientNetB0
   model, dramatically reducing false positives from the heuristic stage.

The CNN runs only when a collision candidate is detected (not on every frame),
so inference cost is negligible for normal traffic.

---

## Directory Structure

```
backend/
├── ai/
│   ├── datasets/
│   │   ├── downloader.py        Kaggle API download + extraction
│   │   ├── preprocessor.py      Image loading, validation, crop helpers
│   │   ├── augmentation.py      TF augmentation pipeline (PH weather conditions)
│   │   └── data_loader.py       tf.data.Dataset builder (stratified split, balance)
│   ├── models/
│   │   └── accident_cnn.py      EfficientNetB0 / MobileNetV2 / ResNet50V2 factories
│   ├── training/
│   │   ├── config.py            TrainingConfig dataclass (env-overridable)
│   │   ├── callbacks.py         ModelCheckpoint, EarlyStopping, ReduceLROnPlateau
│   │   ├── metrics.py           Confusion matrix, ROC/AUC, classification report
│   │   └── trainer.py           Two-phase orchestrator (frozen → fine-tune)
│   ├── inference/
│   │   ├── classifier.py        Thread-safe singleton CNN classifier
│   │   └── onnx_exporter.py     TF → ONNX / TFLite conversion + validation
│   ├── scripts/
│   │   ├── train.py             CLI training entry point
│   │   ├── evaluate.py          CLI evaluation entry point
│   │   └── export.py            CLI ONNX/TFLite export entry point
│   ├── checkpoints/             Saved Keras models (created at training time)
│   ├── logs/                    TensorBoard + training.log
│   ├── exports/                 ONNX / TFLite outputs
│   └── data/                    Downloaded datasets
└── app/
    └── services/
        └── accident_classifier.py   Integration layer (uses ai.inference)
```

---

## 1. Environment Setup

### Install dependencies

```bash
cd backend
pip install -r requirements.txt
```

For GPU training, replace `tensorflow` with the GPU-enabled build:

```bash
pip install tensorflow[and-cuda]      # TF 2.14+ (CUDA 12)
# or
pip install tensorflow-gpu==2.13.0   # older CUDA 11.x
```

### Verify GPU detection

```python
import tensorflow as tf
print(tf.config.list_physical_devices('GPU'))
# [PhysicalDevice(name='/physical_device:GPU:0', device_type='GPU')]
```

---

## 2. Kaggle Dataset Setup

### Get your API key

1. Log in to [kaggle.com](https://www.kaggle.com)
2. Go to **Account → API → Create New Token**
3. This downloads `kaggle.json` — place it at `~/.kaggle/kaggle.json`

```bash
mkdir -p ~/.kaggle
mv ~/Downloads/kaggle.json ~/.kaggle/kaggle.json
chmod 600 ~/.kaggle/kaggle.json
```

### Recommended datasets

| Dataset | Kaggle slug | Description |
|---------|-------------|-------------|
| Accident Detection from CCTV Footage | `ckay16/accident-detection-from-cctv-footage` | **Primary** — binary accident/non-accident CCTV frames |
| Car Accident Detection Image Data | `wanderdust/car-accident-detection-image-data` | Secondary — additional accident images |
| Car Accident Dataset | `sanchit2843/car-accident-dataset` | Tertiary — broader categories |

For Philippine road conditions, prioritise datasets containing motorcycles,
tricycles, and jeepneys. The primary dataset is the best starting point.

---

## 3. Training

### Quick start (single command)

```bash
cd backend

python -m ai.scripts.train \
    --kaggle-user YOUR_USERNAME \
    --kaggle-key  YOUR_API_KEY \
    --dataset     ckay16/accident-detection-from-cctv-footage \
    --backbone    efficientnet_b0 \
    --epochs      30 \
    --batch-size  32
```

### Train on pre-downloaded data

```bash
# If you already have the dataset extracted:
python -m ai.scripts.train \
    --data-dir ai/data/accident-detection-from-cctv-footage \
    --backbone efficientnet_b0 \
    --epochs   30
```

### Key training arguments

| Argument | Default | Description |
|----------|---------|-------------|
| `--backbone` | `efficientnet_b0` | Model architecture |
| `--epochs` | 30 | Phase-1 epochs (frozen backbone) |
| `--fine-tune-epochs` | 20 | Phase-2 epochs (unfrozen top layers) |
| `--batch-size` | 32 | Images per batch (reduce to 8–16 on CPU) |
| `--lr` | 1e-3 | Phase-1 learning rate |
| `--fine-tune-lr` | 5e-6 | Phase-2 learning rate (must be much lower) |
| `--patience` | 8 | Early stopping patience (epochs) |
| `--no-augment` | off | Disable augmentation (faster, lower accuracy) |
| `--no-mixed-precision` | off | Disable fp16 (use on CPU / old GPU) |

### Backbone comparison

| Backbone | Params | Inference (CPU) | Recommended for |
|----------|--------|-----------------|-----------------|
| `efficientnet_b0` | 4 M | ~35 ms | **Default — best accuracy/speed balance** |
| `efficientnet_b2` | 7 M | ~55 ms | Higher accuracy, more VRAM |
| `mobilenet_v2` | 3 M | ~20 ms | Resource-constrained servers |
| `resnet50v2` | 23 M | ~80 ms | Baseline comparison |

### Training phases

**Phase 1 — frozen backbone (epochs 1–N):**
The ImageNet-pretrained backbone is frozen. Only the classification head
(Dense 256 → BatchNorm → Dropout → Dense 1) trains. Converges fast.

**Phase 2 — fine-tuning (epochs N+1–M):**
The top 20 layers of the backbone are unfrozen and trained with a learning
rate 200× smaller than phase 1. Adapts ImageNet features to accident detection.

### Monitor training

```bash
tensorboard --logdir ai/logs
# Open http://localhost:6006
```

---

## 4. Evaluation

### Full test-set evaluation

```bash
python -m ai.scripts.evaluate \
    --model    ai/checkpoints/accident_classifier_final \
    --data-dir ai/data/accident-detection-from-cctv-footage

# Outputs to ai/eval/:
#   classification_report.txt
#   confusion_matrix.png
#   roc_curve.png
#   metrics.json
```

### Single-image sanity check

```bash
python -m ai.scripts.evaluate \
    --model ai/checkpoints/accident_classifier_final \
    --image path/to/test_frame.jpg

# Image: test_frame.jpg
#   Accident probability : 0.9312
#   Prediction           : Accident
#   Threshold            : 0.5
```

### Expected metrics on primary dataset

With EfficientNetB0 after full two-phase training:

| Metric | Target |
|--------|--------|
| Accuracy | ≥ 0.90 |
| Precision | ≥ 0.88 |
| Recall | ≥ 0.88 |
| F1 | ≥ 0.88 |
| AUC | ≥ 0.95 |

If recall is below target, lower the classification threshold:

```bash
python -m ai.scripts.evaluate --threshold 0.35
```

Then update `AI_CNN_WEIGHT` and `ACCIDENT_MIN_THRESHOLD` in the environment.

---

## 5. Model Export

### ONNX (CPU inference without TensorFlow)

```bash
pip install tf2onnx onnx onnxruntime

python -m ai.scripts.export \
    --model    ai/checkpoints/accident_classifier_final \
    --formats  onnx \
    --validate          # runs a dummy inference to confirm the export
```

### TFLite (edge deployment: Raspberry Pi, Jetson Nano)

```bash
# Dynamic-range quantisation (no calibration data needed)
python -m ai.scripts.export --formats tflite

# INT8 quantisation (fastest, smallest — needs calibration images)
python -m ai.scripts.export \
    --formats  tflite \
    --quantize \
    --calib-dir ai/data/accident-detection-from-cctv-footage/train/Accident
```

| Format | Size | Inference (CPU) | Notes |
|--------|------|-----------------|-------|
| Keras SavedModel | ~16 MB | ~35 ms | Default — used by the detection pipeline |
| ONNX | ~12 MB | ~18 ms | No TF runtime needed |
| TFLite (fp32) | ~12 MB | ~22 ms | Edge deployment |
| TFLite (INT8) | ~4 MB | ~8 ms | Raspberry Pi / Jetson |

---

## 6. Configuration Reference

### Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `AI_MODEL_PATH` | `ai/checkpoints/accident_classifier_final` | Path to trained model |
| `AI_CNN_WEIGHT` | `0.65` | CNN weight in heuristic blend (0=heuristic only, 1=CNN only) |
| `ACCIDENT_CONFIRMED_THRESHOLD` | `0.85` | Blended score ≥ this → "confirmed" (alert) |
| `ACCIDENT_MIN_THRESHOLD` | `0.40` | Blended score ≥ this → "pending" (review) |

### Confidence blending formula

```
blended = CNN_WEIGHT × cnn_probability + (1 − CNN_WEIGHT) × heuristic_confidence
```

The heuristic acts as a Bayesian prior: even a confident CNN output is
down-weighted if the collision geometry is implausible, reducing false positives.

---

## 7. Adding More Data (Filipino Road Conditions)

The system is designed to absorb additional datasets without retraining from scratch.

### Add Philippine-specific data

1. Collect CCTV footage from local sources (barangay CCTVs, MMDA feeds, dashcam videos).
2. Extract frames at 1 fps with:

   ```bash
   python - <<'EOF'
   import cv2, pathlib
   cap = cv2.VideoCapture("dashcam.mp4")
   out = pathlib.Path("ai/data/custom/Accident")
   out.mkdir(parents=True, exist_ok=True)
   i = 0
   while True:
       ret, frame = cap.read()
       if not ret: break
       if i % 30 == 0:  # 1 fps @ 30 fps source
           cv2.imwrite(str(out / f"frame_{i:06d}.jpg"), frame)
       i += 1
   EOF
   ```

3. Label frames into `Accident/` and `Non Accident/` subdirectories.
4. Add the root directory to `--data-dir` or merge into `ai/data/custom/`.
5. Retrain:

   ```bash
   python -m ai.scripts.train --data-dir ai/data/custom --backbone efficientnet_b0
   ```

### Recommended vehicle classes for Philippine data

Priority annotation targets: motorcycle, tricycle, jeepney, bus, UV express,
truck, private car — at urban intersections, in rain, at night, in mixed traffic.

---

## 8. Deployment

### Local (default)

The model loads automatically on the first collision event. No configuration
required if the model is at the default path `ai/checkpoints/accident_classifier_final`.

### Docker

```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Copy trained model
COPY ai/checkpoints/accident_classifier_final ai/checkpoints/accident_classifier_final

ENV AI_MODEL_PATH=ai/checkpoints/accident_classifier_final
ENV AI_CNN_WEIGHT=0.65

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### GPU inference

```bash
pip install tensorflow[and-cuda]
# TF auto-detects CUDA — no code changes needed
```

### Production tuning checklist

- [ ] Verify `ACCIDENT_CONFIRMED_THRESHOLD` against your dataset's precision/recall trade-off
- [ ] Set `AI_CNN_WEIGHT=0.8` if the CNN F1 > 0.92 (trust CNN more)
- [ ] Enable mixed precision: `TF_ENABLE_AUTO_MIXED_PRECISION=1`
- [ ] Monitor inference latency via detection worker logs
- [ ] Retrain every 3–6 months as new road conditions emerge

---

## 9. Troubleshooting

**Model not loading**
```
CNN model not found at ai/checkpoints/... — using heuristic fallback.
```
Train a model first: `python -m ai.scripts.train ...`

**Out of memory on GPU**
Lower batch size: `--batch-size 16` or `--batch-size 8`.
Disable mixed precision on old GPUs: `--no-mixed-precision`.

**Low recall (missing accidents)**
Lower the threshold: set `ACCIDENT_MIN_THRESHOLD=0.30` and evaluate the
false-negative rate. Consider adding more accident samples in underrepresented
conditions (night, rain, motorcycle collisions).

**Training stuck at ~50% accuracy**
Dataset may be severely imbalanced. Verify class counts with:
```bash
python -m ai.scripts.evaluate --data-dir your/data/dir --model path/to/model
```
If one class has < 20% of samples, add `--no-class-weights` is the wrong fix —
instead collect more data for the minority class.

**Kaggle download fails**
Check credentials: `kaggle datasets list` should return results. If behind a
proxy, set `HTTPS_PROXY` before running.
