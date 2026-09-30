"""Vehicle + person detector — lazy-loaded, graceful fallback when a model is absent.

Runs two models per frame:

  - **Vehicle model**: `ai/checkpoints/visionix_vehicle_v1.pt`, a YOLOv11 fine-tuned
    on real + Roboflow Philippine road-vehicle data (backend/ai/scripts/train_yolov11.py,
    docs/aws/08_SAGEMAKER_YOLOV11_TRAINING.md). Classes: Bus, Car, Jeep, Motor,
    Tricycle, Van — a real local vehicle taxonomy, not COCO's generic set (COCO has
    no "tricycle"/"jeep" class at all; the old code mapped both into "car"/"motorcycle").
    Verified (training job visionix-yolov11-20260930-092350, stopped at 72/100
    epochs by a since-fixed max-runtime bug in launch_sagemaker_training.py --
    real checkpoint, not the full requested run): mAP50 0.916, mAP50-95 0.750 on
    a 2,289-image held-out validation split. Metrics plateaued from ~epoch 45
    onward (fluctuating 0.89-0.92 mAP50 rather than still climbing), so this is
    likely close to what more epochs on this same dataset would give. Not yet through the
    plan's promotion gate (ONNX export, edge-hardware test) — real-camera accuracy is
    IMPLEMENTED_NOT_VERIFIED until that happens.
  - **Person model**: the original YOLOv8 COCO cascade, unchanged. The vehicle model
    above has no "person" class, so pedestrian detection still depends entirely on
    this model — swapping it out would have silently broken person-vehicle accident
    detection, so it's kept exactly as it was.

If the vehicle checkpoint is missing (e.g. a fresh checkout that hasn't pulled it
from s3://visionix-ml/training/.../output/model.tar.gz yet), vehicle detection
falls back to the COCO model's own car/motorcycle/bus/truck classes -- same
behavior as before this model existed, not a hard failure.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

# The fine-tuned model's own classes (verified against the checkpoint itself,
# not assumed): {0: 'Bus', 1: 'Car', 2: 'Jeep', 3: 'Motor', 4: 'Tricycle', 5: 'Van'}
_VEHICLE_MODEL_PATH = Path(__file__).parents[3] / "ai" / "checkpoints" / "visionix_vehicle_v1.pt"
_VEHICLE_MODEL_CLASSES: dict[int, str] = {
    0: "bus", 1: "car", 2: "jeep", 3: "motor", 4: "tricycle", 5: "van",
}
_VEHICLE_MODEL_CONF: dict[int, float] = {i: 0.25 for i in _VEHICLE_MODEL_CLASSES}

# COCO class IDs we still care about from the person/fallback model.
_COCO_PERSON_CLASS = 0
_COCO_VEHICLE_FALLBACK: dict[int, str] = {
    2: "car",         # also jeepneys/vans when the fine-tuned model is unavailable
    3: "motorcycle",  # also tricycles/sidecars/e-bikes when the fine-tuned model is unavailable
    5: "bus",
    7: "truck",
}
_COCO_CLASS_CONF: dict[int, float] = {
    _COCO_PERSON_CLASS: 0.45,   # strict; false positives cause bogus alerts
    2: 0.25, 3: 0.25, 5: 0.25, 7: 0.25,
}

# Preferred COCO model -> fallback (still needed for "person" regardless of the
# vehicle model's availability).
_COCO_MODEL_CASCADE = ["yolov8s.pt", "yolov8n.pt"]


@dataclass
class Detection:
    class_name: str
    confidence: float
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2
    plate: str = field(default="")


class VehicleDetector:
    """Wraps two YOLO models: the fine-tuned vehicle-type model (primary, for
    vehicles) and YOLOv8-COCO (for people, and as a vehicle fallback)."""

    def __init__(self, conf: float = 0.15) -> None:
        self.conf         = conf   # global pre-filter; per-class filter applied afterwards
        self._vehicle_model = None
        self._coco_model     = None
        self._tried           = False

    def _load(self) -> None:
        if self._tried:
            return
        self._tried = True
        try:
            from ultralytics import YOLO  # type: ignore[import]
        except Exception:  # noqa: BLE001
            return

        if _VEHICLE_MODEL_PATH.is_file():
            try:
                self._vehicle_model = YOLO(str(_VEHICLE_MODEL_PATH))
                print(f"[VehicleDetector] loaded fine-tuned vehicle model {_VEHICLE_MODEL_PATH.name}")
            except Exception as exc:  # noqa: BLE001
                print(f"[VehicleDetector] fine-tuned vehicle model failed to load: {exc}")
        else:
            print(f"[VehicleDetector] {_VEHICLE_MODEL_PATH} not found -- "
                  "falling back to COCO classes for vehicles. Pull it from "
                  "s3://visionix-ml/training/<job-name>/output/model.tar.gz "
                  "(see backend/ai/scripts/launch_sagemaker_training.py).")

        for name in _COCO_MODEL_CASCADE:
            try:
                self._coco_model = YOLO(name)
                print(f"[VehicleDetector] loaded {name}")
                break
            except Exception:  # noqa: BLE001
                continue

    def available(self) -> bool:
        self._load()
        return self._vehicle_model is not None or self._coco_model is not None

    def detect(self, frame: np.ndarray) -> list[Detection]:
        self._load()
        out: list[Detection] = []

        if self._coco_model is not None:
            results = self._coco_model.predict(frame, verbose=False, conf=self.conf, imgsz=640)
            for result in results:
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    conf = round(float(box.conf[0]), 3)

                    if cls_id == _COCO_PERSON_CLASS:
                        if conf < _COCO_CLASS_CONF[_COCO_PERSON_CLASS]:
                            continue
                        out.append(_to_detection(box, conf, "person"))
                        continue

                    # Only use COCO's own vehicle classes when the fine-tuned
                    # model isn't available -- it supersedes these otherwise
                    # (real Bus/Car/Jeep/Motor/Tricycle/Van labels vs COCO's
                    # coarser car/motorcycle/bus/truck).
                    if self._vehicle_model is None and cls_id in _COCO_VEHICLE_FALLBACK:
                        if conf < _COCO_CLASS_CONF.get(cls_id, 0.25):
                            continue
                        out.append(_to_detection(box, conf, _COCO_VEHICLE_FALLBACK[cls_id]))

        if self._vehicle_model is not None:
            results = self._vehicle_model.predict(frame, verbose=False, conf=self.conf, imgsz=640)
            for result in results:
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    if cls_id not in _VEHICLE_MODEL_CLASSES:
                        continue
                    conf = round(float(box.conf[0]), 3)
                    if conf < _VEHICLE_MODEL_CONF.get(cls_id, 0.25):
                        continue
                    out.append(_to_detection(box, conf, _VEHICLE_MODEL_CLASSES[cls_id]))

        return out


def _to_detection(box, conf: float, class_name: str) -> Detection:
    x1, y1, x2, y2 = map(int, box.xyxy[0])
    return Detection(class_name=class_name, confidence=conf, bbox=(x1, y1, x2, y2))
