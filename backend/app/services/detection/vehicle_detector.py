"""YOLOv8 vehicle detector — lazy-loaded, graceful fallback when ultralytics is absent.

Detected COCO classes and their real-world equivalents
──────────────────────────────────────────────────────
  person     (0)  – pedestrians, riders dismounted from vehicles
  bicycle    (1)  – bicycles, push-bikes
  car        (2)  – private cars, jeepneys, vans
  motorcycle (3)  – motorcycles, scooters, tricycles (3-wheel sidecar rigs),
                    e-bikes — COCO has no separate "tricycle" class so all
                    3-wheeled motorised vehicles map here
  bus        (5)  – buses, minibuses
  truck      (7)  – trucks, lorries, pick-ups

Model cascade: tries yolov8s.pt (higher accuracy) first; falls back to
yolov8n.pt (smaller, ~6 MB) if the larger model is not present.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

# COCO class IDs we care about — covers every road-legal wheeled vehicle
# plus pedestrians (essential for person-vehicle accident detection).
_VEHICLE_CLASSES: dict[int, str] = {
    0: "person",
    1: "bicycle",
    2: "car",
    3: "motorcycle",   # includes tricycles / sidecars / e-bikes
    5: "bus",
    7: "truck",
}

# Per-class minimum confidence.  Person is set much higher than vehicles to
# suppress false positives from road markings, shadows, and background objects
# that weakly resemble a human silhouette at low confidence.
_CLASS_CONF: dict[int, float] = {
    0: 0.45,   # person     — strict; false positives cause bogus alerts
    1: 0.25,   # bicycle
    2: 0.25,   # car
    3: 0.25,   # motorcycle
    5: 0.25,   # bus
    7: 0.25,   # truck
}

# Preferred model → fallback model
_MODEL_CASCADE = ["yolov8s.pt", "yolov8n.pt"]


@dataclass
class Detection:
    class_name: str
    confidence: float
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2
    plate: str = field(default="")


class VehicleDetector:
    """Wraps YOLOv8.  Model is downloaded on first use if not cached."""

    def __init__(self, conf: float = 0.15) -> None:
        self.conf    = conf   # global pre-filter; per-class filter applied afterwards
        self._model  = None
        self._tried  = False

    def _load(self) -> None:
        if self._tried:
            return
        self._tried = True
        try:
            from ultralytics import YOLO  # type: ignore[import]
            for name in _MODEL_CASCADE:
                try:
                    self._model = YOLO(name)
                    print(f"[VehicleDetector] loaded {name}")
                    return
                except Exception:  # noqa: BLE001
                    continue
        except Exception:  # noqa: BLE001
            pass
        self._model = None

    def available(self) -> bool:
        self._load()
        return self._model is not None

    def detect(self, frame: np.ndarray) -> list[Detection]:
        self._load()
        if self._model is None:
            return []

        results = self._model.predict(frame, verbose=False, conf=self.conf, imgsz=640)
        out: list[Detection] = []
        for result in results:
            for box in result.boxes:
                cls_id = int(box.cls[0])
                if cls_id not in _VEHICLE_CLASSES:
                    continue
                conf = round(float(box.conf[0]), 3)
                # Apply per-class confidence threshold to reduce false positives.
                # This is especially important for "person" (class 0) where the
                # global 0.15 threshold admits too many false detections.
                if conf < _CLASS_CONF.get(cls_id, 0.25):
                    continue
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                out.append(
                    Detection(
                        class_name=_VEHICLE_CLASSES[cls_id],
                        confidence=conf,
                        bbox=(x1, y1, x2, y2),
                    )
                )
        return out
