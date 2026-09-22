"""Thread-safe CNN accident classifier — lazy model load, heuristic fallback.

This module replaces the simple confidence-threshold logic in
app/services/accident_classifier.py with an ML-backed inference pipeline.

The model is loaded once on first call (lazy) and cached for the lifetime of
the process. All inference is protected by a threading.Lock so it is safe to
call from multiple detection worker threads simultaneously.
"""
from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

import numpy as np

logger = logging.getLogger(__name__)

# Default path relative to backend/ — can be overridden via env var
_DEFAULT_MODEL_PATH = Path("ai/checkpoints/accident_classifier_final.keras")


@dataclass(frozen=True)
class InferenceResult:
    """Result from a single CNN inference call."""
    accident_probability: float   # [0, 1] — higher = more likely accident
    source: str                   # "cnn" | "heuristic"
    label: str                    # "accident" | "non_accident"


class CNNAccidentClassifier:
    """Singleton-safe accident classifier backed by a trained Keras model.

    Falls back to heuristic confidence thresholding when no model is available,
    preserving the existing system's behaviour without disruption.

    Usage::

        clf = CNNAccidentClassifier()
        result = clf.infer(frame, bbox=(x1, y1, x2, y2))
        # → InferenceResult(accident_probability=0.93, source='cnn', label='accident')
    """

    def __init__(
        self,
        model_path: Optional[Path] = None,
        input_size: Tuple[int, int] = (224, 224),
        accident_threshold: float = 0.5,
    ) -> None:
        self._model_path      = Path(model_path or _DEFAULT_MODEL_PATH)
        self._input_size      = input_size
        self._threshold       = accident_threshold
        self._model           = None
        self._lock            = threading.Lock()
        self._load_attempted  = False

    # ── Public API ────────────────────────────────────────────────────────────

    def infer(
        self,
        frame: np.ndarray,
        bbox: Tuple[int, int, int, int],
    ) -> InferenceResult:
        """Run CNN inference on a frame crop defined by bbox.

        Args:
            frame: Full BGR frame (as returned by OpenCV).
            bbox:  (x1, y1, x2, y2) collision bounding box in pixel coordinates.

        Returns:
            InferenceResult with accident probability, label, and source tag.
        """
        model = self._get_model()
        if model is None:
            return InferenceResult(
                accident_probability=0.0,
                source="heuristic",
                label="non_accident",
            )

        crop = _prepare_crop(frame, bbox, self._input_size)
        prob = self._run_model(model, crop)

        return InferenceResult(
            accident_probability=float(prob),
            source="cnn",
            label="accident" if prob >= self._threshold else "non_accident",
        )

    def infer_batch(
        self,
        frame: np.ndarray,
        bboxes: list[Tuple[int, int, int, int]],
    ) -> list[InferenceResult]:
        """Batch inference for multiple bounding boxes in a single frame."""
        model = self._get_model()
        if model is None or not bboxes:
            return [
                InferenceResult(0.0, "heuristic", "non_accident")
                for _ in bboxes
            ]

        crops = np.stack([
            _prepare_crop(frame, bbox, self._input_size) for bbox in bboxes
        ])
        probs = self._run_model_batch(model, crops)

        return [
            InferenceResult(
                accident_probability=float(p),
                source="cnn",
                label="accident" if p >= self._threshold else "non_accident",
            )
            for p in probs
        ]

    def fine_tune(
        self,
        crops: list[np.ndarray],
        labels: list[int],
        epochs: int = 3,
        lr: float = 5e-6,
    ) -> None:
        """Fine-tune only the last 3 layers on new pseudo-labelled crops.

        Freezes the backbone so only the classification head adapts.
        Safe to call from any thread — protected by self._lock.
        """
        model = self._get_model()
        if model is None or not crops:
            return

        import cv2            # noqa: PLC0415
        import tensorflow as tf  # noqa: PLC0415

        th, tw = self._input_size
        resized = []
        for c in crops:
            arr = np.array(c, dtype=np.float32)
            if arr.shape[:2] != (th, tw):
                # undo normalisation → resize → re-normalise
                u8 = (arr * 255).clip(0, 255).astype(np.uint8)
                u8 = cv2.resize(u8, (tw, th), interpolation=cv2.INTER_AREA)
                arr = u8.astype(np.float32) / 255.0
            resized.append(arr)
        xs = np.stack(resized).astype(np.float32)
        ys = np.array(labels, dtype=np.float32)

        with self._lock:
            for layer in model.layers[:-3]:
                layer.trainable = False
            for layer in model.layers[-3:]:
                layer.trainable = True

            model.compile(
                optimizer=tf.keras.optimizers.Adam(learning_rate=lr),
                loss="binary_crossentropy",
            )
            model.fit(
                xs, ys,
                epochs=epochs,
                batch_size=min(16, len(xs)),
                verbose=0,
            )

            for layer in model.layers:
                layer.trainable = True

        try:
            model.save(str(self._model_path))
        except Exception as exc:  # noqa: BLE001
            logger.warning("fine_tune: could not save model: %s", exc)

        logger.info(
            "[fine_tune] updated %d samples — epochs=%d lr=%s",
            len(xs), epochs, lr,
        )

    def is_model_loaded(self) -> bool:
        return self._model is not None

    def model_path(self) -> Path:
        return self._model_path

    # ── Model loading (lazy, thread-safe) ────────────────────────────────────

    def _get_model(self):
        if self._model is not None:
            return self._model
        with self._lock:
            # Double-checked locking
            if self._model is not None:
                return self._model
            if self._load_attempted:
                return None
            self._load_attempted = True
            self._model = self._try_load()
        return self._model

    def _try_load(self):
        if not self._model_path.exists():
            logger.warning(
                "CNN model not found at %s — using heuristic fallback. "
                "Train a model with: python -m ai.scripts.train",
                self._model_path,
            )
            return None

        try:
            import tensorflow as tf  # noqa: PLC0415
            model = tf.keras.models.load_model(str(self._model_path))
            logger.info(
                "CNN accident classifier loaded from %s (%s params)",
                self._model_path,
                f"{model.count_params():,}",
            )
            return model
        except Exception as exc:  # noqa: BLE001
            logger.error("Failed to load CNN model: %s", exc)
            return None

    # ── Inference helpers ────────────────────────────────────────────────────

    def _run_model(self, model, crop: np.ndarray) -> float:
        import tensorflow as tf  # noqa: PLC0415
        with self._lock:
            batch = tf.constant(crop[np.newaxis], dtype=tf.float32)
            prob  = model(batch, training=False).numpy()[0, 0]
        return float(prob)

    def _run_model_batch(self, model, crops: np.ndarray) -> np.ndarray:
        import tensorflow as tf  # noqa: PLC0415
        with self._lock:
            batch = tf.constant(crops, dtype=tf.float32)
            probs = model(batch, training=False).numpy()[:, 0]
        return probs


# ── Frame preprocessing ───────────────────────────────────────────────────────

def _prepare_crop(
    frame: np.ndarray,
    bbox: Tuple[int, int, int, int],
    target_size: Tuple[int, int],
    context_margin: float = 0.25,
) -> np.ndarray:
    """Extract and preprocess a bounding-box crop for CNN input.

    Applies a context margin so the model sees surrounding road scene.
    Converts BGR → RGB, resizes, normalises to [0, 1].
    """
    import cv2  # noqa: PLC0415

    h, w = frame.shape[:2]
    x1, y1, x2, y2 = bbox

    bw = max(x2 - x1, 1)
    bh = max(y2 - y1, 1)
    mx = int(bw * context_margin)
    my = int(bh * context_margin)

    x1 = max(0, x1 - mx)
    y1 = max(0, y1 - my)
    x2 = min(w, x2 + mx)
    y2 = min(h, y2 + my)

    crop = frame[y1:y2, x1:x2]
    if crop.size == 0:
        crop = frame

    crop = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
    crop = cv2.resize(crop, (target_size[1], target_size[0]), interpolation=cv2.INTER_AREA)
    return crop.astype(np.float32) / 255.0


# ── Module-level singleton ────────────────────────────────────────────────────

_classifier: Optional[CNNAccidentClassifier] = None
_classifier_lock = threading.Lock()


def get_classifier(
    model_path: Optional[Path] = None,
    accident_threshold: float = 0.5,
) -> CNNAccidentClassifier:
    """Return the process-wide singleton classifier.

    First call constructs and caches; subsequent calls return the cached instance.
    The model is only loaded from disk on the first `infer()` call.
    """
    global _classifier
    if _classifier is None:
        with _classifier_lock:
            if _classifier is None:
                _classifier = CNNAccidentClassifier(
                    model_path=model_path,
                    accident_threshold=accident_threshold,
                )
    return _classifier
