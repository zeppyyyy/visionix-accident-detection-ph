"""Vehicle detector — lazy-loaded, graceful fallback when a model is absent.

Runs two models per frame:

  - **Vehicle model**: `ai/checkpoints/visionix_vehicle_v2.pt`, now a YOLO26n fine-tuned
    on merged-detect-v4 (base Visionix set + selfdev-l0ovg/ph-vehicles + thesis-vdkcz/
    vehicle-classification-philippines v3, all CC BY 4.0, globally deduplicated by content
    hash with a hash-bucketed train/val/test split -- see SageMaker job
    visionix-yolov11-20261018-143907, s3://visionix-ml/datasets/merged-detect-v4/).
    Classes unchanged: Bus, Car, Jeep, Motor, Tricycle, Van, Truck.
    Held-out test (1,962 images, zero train/test leakage by construction -- unlike the
    v2 test set this replaces, which had 16 real leaked pairs found after the fact):
    mAP50 0.930, mAP50-95 0.792 overall. Per class: Bus 0.993, Car 0.939, Jeep 0.984,
    Motor 0.892, Tricycle 0.934, Van 0.966, Truck 0.803 (mAP50).
    CAVEAT: this is not a clean architecture-only comparison against the checkpoint it
    replaces -- it was also trained on ~50% more data (the Thesis dataset alone added
    6,854 images the previous checkpoint never saw). Evaluated head-to-head on this same
    test set, the previous checkpoint scored only 0.654 overall mAP50, but some of that
    gap is "more/broader training data", not purely "YOLO26 > YOLO11". Whatever the
    attribution, every class improved and none regressed, so it was promoted regardless.
    Not yet through the full promotion gate (ONNX export, edge-hardware test per
    docs/aws/08) -- same as the previous checkpoint, real-camera accuracy is
    IMPLEMENTED_NOT_VERIFIED until that happens.
  - **COCO model**: the YOLOv8 COCO cascade. Only loaded and run when the fine-tuned
    model's checkpoint is absent -- the fine-tuned model now covers every vehicle
    class COCO would add, so running a second full YOLO pass every frame when it's
    already loaded would be pure wasted CPU. Persons are never emitted.

If the vehicle checkpoint is missing (e.g. a fresh checkout that hasn't pulled it
from s3://visionix-ml/training/.../output/model.tar.gz yet), vehicle detection
falls back to the COCO model's own car/motorcycle/bus/truck classes -- same
behavior as before this model existed, not a hard failure.

Optionally, when a camera_id is passed to detect(), a third pass runs:
GenericObjectDetector (background subtraction, class-agnostic -- see that
module's docstring). It only contributes boxes that don't already overlap a
semantic detection, so it fills gaps (an object the trained classes don't
recognise, e.g. a demo prop) without duplicate-boxing real vehicles the
other two passes already found. Background subtraction is noisy outdoors,
so this is intentionally conservative -- it never replaces the semantic
passes, only supplements them.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional
from pathlib import Path

import numpy as np

# The fine-tuned model's own classes (verified against the checkpoint itself,
# not assumed): {0: 'Bus', 1: 'Car', 2: 'Jeep', 3: 'Motor', 4: 'Tricycle', 5: 'Van', 6: 'Truck'}
# Class 7 ("e-bike") has never existed in any checkpoint trained so far -- harmless
# dead code (the model can't emit an id it was never trained with), kept in case a
# future retrain adds it.
_VEHICLE_MODEL_PATH = Path(__file__).parents[3] / "ai" / "checkpoints" / "visionix_vehicle_v2.pt"
_VEHICLE_MODEL_CLASSES: dict[int, str] = {
    0: "bus", 1: "car", 2: "jeep", 3: "motor", 4: "tricycle", 5: "van", 6: "truck", 7: "e-bike",
}
_VEHICLE_MODEL_CONF: dict[int, float] = {i: 0.25 for i in _VEHICLE_MODEL_CLASSES}

_DUPLICATE_IOU = 0.5
_COCO_ID_OFFSET = 1_000_000  # keeps COCO track ids apart from the fine-tuned model's ids
_TRACKER = "bytetrack.yaml"
_COCO_VEHICLE_FALLBACK: dict[int, str] = {
    2: "car",         # also jeepneys/vans when the fine-tuned model is unavailable
    3: "motorcycle",  # also tricycles/sidecars/e-bikes when the fine-tuned model is unavailable
    5: "bus",
    7: "truck",
}
_COCO_CLASS_CONF: dict[int, float] = {2: 0.25, 3: 0.25, 5: 0.25, 7: 0.25}

_COCO_MODEL_CASCADE = ["yolov8s.pt", "yolov8n.pt"]


@dataclass
class Detection:
    class_name: str
    confidence: float
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2
    plate: str = field(default="")
    track_id: Optional[int] = None


class VehicleDetector:
    """Wraps two YOLO models: the fine-tuned vehicle-type model (primary, for
    vehicles) and YOLOv8-COCO (for people, and as a vehicle fallback)."""

    def __init__(self, conf: float = 0.15) -> None:
        self.conf         = conf   # global pre-filter; per-class filter applied afterwards
        self._vehicle_model = None
        self._coco_model     = None
        self._tried           = False
        self._generic_detectors: dict[str, "GenericObjectDetector"] = {}  # one per camera -- background model is scene-specific
        # Opt-in only -- background subtraction is noisy outdoors (shadows,
        # swaying trees), so it must be explicitly enabled per camera rather
        # than silently running everywhere a camera_id happens to be passed.
        self._generic_enabled: set[str] = set()

    def enable_generic_detection(self, camera_id: str) -> None:
        """Turn on the background-subtraction supplementary pass for one
        camera -- intended for controlled/demo scenes, not real road cameras."""
        self._generic_enabled.add(camera_id)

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

        if self._vehicle_model is None:
            # Only needed as a fallback when the fine-tuned model is absent --
            # don't pay the load time/memory cost of a second model otherwise.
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

    def detect(self, frame: np.ndarray, camera_id: Optional[str] = None) -> list[Detection]:
        self._load()
        out: list[Detection] = []
        coco_vehicles: list[Detection] = []

        # The fine-tuned model now covers all 7 real vehicle classes (bus, car,
        # jeep, motor, tricycle, van, truck -- truck was added later; see
        # visionix_vehicle_v2.pt's data.yaml). COCO was only ever needed as a
        # fallback for classes the fine-tuned model lacked, or when it's absent
        # entirely. Running a second full YOLO pass every frame when the
        # fine-tuned model is already loaded is now pure wasted CPU on a
        # machine that's already saturated -- skip it.
        if self._coco_model is not None and self._vehicle_model is None:
            results = _track(self._coco_model, frame, self.conf)
            for result in results:
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    conf = round(float(box.conf[0]), 3)
                    tid = _box_id(box, _COCO_ID_OFFSET)

                    if cls_id in _COCO_VEHICLE_FALLBACK:
                        if conf < _COCO_CLASS_CONF.get(cls_id, 0.25):
                            continue
                        coco_vehicles.append(_to_detection(box, conf, _COCO_VEHICLE_FALLBACK[cls_id], tid))

        fine: list[Detection] = []
        if self._vehicle_model is not None:
            results = _track(self._vehicle_model, frame, self.conf)
            for result in results:
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    if cls_id not in _VEHICLE_MODEL_CLASSES:
                        continue
                    conf = round(float(box.conf[0]), 3)
                    if conf < _VEHICLE_MODEL_CONF.get(cls_id, 0.25):
                        continue
                    fine.append(_to_detection(box, conf, _VEHICLE_MODEL_CLASSES[cls_id], _box_id(box, 0)))
            out.extend(fine)

        # A COCO vehicle that overlaps a fine-tuned box is the same vehicle; keep one.
        # Every vehicle class is COCO-only when the fine-tuned model is absent; otherwise
        # this only adds COCO boxes the fine-tuned model missed (no class is COCO-exclusive
        # anymore -- the fine-tuned model now covers bus/car/jeep/motor/tricycle/van/truck).
        for det in coco_vehicles:
            if all(_iou(det.bbox, f.bbox) < _DUPLICATE_IOU for f in fine):
                out.append(det)

        if camera_id is not None and camera_id in self._generic_enabled:
            from .generic_object_detector import GenericObjectDetector  # noqa: PLC0415 -- optional, scene-specific
            gen_det = self._generic_detectors.get(camera_id)
            if gen_det is None:
                gen_det = GenericObjectDetector()
                self._generic_detectors[camera_id] = gen_det
            for g in gen_det.detect(frame):
                # Only fill gaps -- never duplicate-box something a semantic
                # pass already found.
                if all(_iou(g.bbox, d.bbox) < _DUPLICATE_IOU for d in out):
                    out.append(Detection(class_name=g.class_name, confidence=g.confidence,
                                          bbox=g.bbox, track_id=None))

        return out


def _track(model, frame: np.ndarray, conf: float):
    try:
        return model.track(frame, persist=True, tracker=_TRACKER, verbose=False, conf=conf, imgsz=640)
    except np.linalg.LinAlgError:
        model.predictor = None
        return model.predict(frame, verbose=False, conf=conf, imgsz=640)


def _iou(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> float:
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    if inter == 0:
        return 0.0
    area_a = (a[2] - a[0]) * (a[3] - a[1])
    area_b = (b[2] - b[0]) * (b[3] - b[1])
    return inter / (area_a + area_b - inter)


def _box_id(box, offset: int) -> Optional[int]:
    if getattr(box, "id", None) is None:
        return None
    return int(box.id[0]) + offset


def _to_detection(box, conf: float, class_name: str, track_id: Optional[int] = None) -> Detection:
    x1, y1, x2, y2 = map(int, box.xyxy[0])
    return Detection(class_name=class_name, confidence=conf, bbox=(x1, y1, x2, y2), track_id=track_id)
