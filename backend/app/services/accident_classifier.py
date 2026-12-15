"""Accident classifier — CNN-backed with heuristic confidence fallback.

Two-tier classification:
  1. CNN inference: if a trained model is present at AI_MODEL_PATH, the
     collision bounding-box crop is fed through the model.
  2. Heuristic fallback: if no model is available, the heuristic collision
     confidence score from CollisionAnalyzer gates the decision.

Both paths produce the same three-valued output: "confirmed" | "pending" | None.

The module is imported as a singleton:

    from app.services.accident_classifier import accident_classifier
    status = accident_classifier.classify(heuristic_confidence, frame=frame, bbox=bbox)
"""
from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Optional, Tuple

import numpy as np

from app.core.config import settings

logger = logging.getLogger(__name__)

# Every accident CNN checkpoint on disk. Their probabilities are averaged, so the
# decision uses all of them rather than one model.
_MODEL_PATHS: list[Path] = [
    Path(os.getenv("AI_MODEL_PATH", "ai/checkpoints/accident_classifier_final.keras")),
    Path("ai/checkpoints/accident_efficientnet_b0_phase1_best.keras"),
    Path("ai/checkpoints/accident_mobilenet_v2_phase1_best.keras"),
    Path("ai/checkpoints/accident_mobilenet_v2_phase2_best.keras"),
]


class _CNNEnsemble:
    """Averages the accident probability of every loaded CNN checkpoint."""

    def __init__(self, paths: list[Path]) -> None:
        from ai.inference.classifier import CNNAccidentClassifier  # noqa: PLC0415
        self._members = [CNNAccidentClassifier(model_path=p, accident_threshold=0.5)
                         for p in paths if p.is_file()]

    def is_model_loaded(self) -> bool:
        return any(m.is_model_loaded() for m in self._members)

    def infer(self, frame: np.ndarray, bbox: Tuple[int, int, int, int]):
        from ai.inference.classifier import InferenceResult  # noqa: PLC0415
        probs = [m.infer(frame, bbox).accident_probability for m in self._members if m.is_model_loaded()]
        if not probs:
            return InferenceResult(accident_probability=0.0, source="heuristic", label="non_accident")
        mean = float(np.mean(probs))
        return InferenceResult(accident_probability=mean, source="cnn",
                               label="accident" if mean >= 0.5 else "non_accident")

# Weight given to CNN score when blending with heuristic confidence.
# 0.0 = pure heuristic, 1.0 = pure CNN.
_CNN_WEIGHT: float = float(os.getenv("AI_CNN_WEIGHT", "0.65"))


class AccidentClassifier:
    """Thread-safe accident classifier — safe to call from any detection worker thread."""

    def __init__(self) -> None:
        self._cnn: Optional[object] = None       # CNNAccidentClassifier | None
        self._cnn_initialised = False

    # ── Public API ────────────────────────────────────────────────────────────

    def classify(
        self,
        heuristic_confidence: float,
        *,
        frame: Optional[np.ndarray] = None,
        bbox: Optional[Tuple[int, int, int, int]] = None,
    ) -> Optional[str]:
        """Classify a collision candidate.

        Args:
            heuristic_confidence: Float [0, 1] from CollisionAnalyzer.
            frame:  Full BGR OpenCV frame (enables CNN inference when provided).
            bbox:   (x1, y1, x2, y2) collision bounding box in the frame.

        Returns:
            "confirmed" — high confidence accident (saves to DB, raises alert).
            "pending"   — medium confidence (saves for human review, no alert).
            None        — below minimum threshold, silently dropped.
        """
        confidence = self._compute_confidence(heuristic_confidence, frame, bbox)
        return self._threshold_gate(confidence)

    def is_cnn_active(self) -> bool:
        """Return True if a trained CNN model is loaded and being used."""
        cnn = self._get_cnn()
        return cnn is not None and cnn.is_model_loaded()

    # ── Confidence computation ────────────────────────────────────────────────

    def _compute_confidence(
        self,
        heuristic: float,
        frame: Optional[np.ndarray],
        bbox: Optional[Tuple[int, int, int, int]],
    ) -> float:
        if frame is None or bbox is None:
            return heuristic

        if _CNN_WEIGHT <= 0.0:
            # Zero weight means the CNN's score can't change the outcome --
            # skip the inference entirely instead of paying its latency for
            # nothing. This is the hot alert path; every ms here delays a
            # real accident notification.
            return heuristic

        cnn = self._get_cnn()
        if cnn is None:
            return heuristic

        try:
            result = cnn.infer(frame, bbox)
            cnn_conf = result.accident_probability
            # Weighted blend: CNN dominates but heuristic acts as prior
            blended = _CNN_WEIGHT * cnn_conf + (1.0 - _CNN_WEIGHT) * heuristic
            logger.debug(
                "Confidence — heuristic=%.3f  cnn=%.3f  blended=%.3f",
                heuristic, cnn_conf, blended,
            )
            return blended
        except Exception as exc:  # noqa: BLE001
            logger.warning("CNN inference failed (%s) — using heuristic.", exc)
            return heuristic

    def _threshold_gate(self, confidence: float) -> Optional[str]:
        if confidence >= settings.ACCIDENT_CONFIRMED_THRESHOLD:
            return "confirmed"
        if confidence >= settings.ACCIDENT_MIN_THRESHOLD:
            return "pending"
        return None

    # ── CNN singleton access ──────────────────────────────────────────────────

    def _get_cnn(self):
        if self._cnn_initialised:
            return self._cnn
        self._cnn_initialised = True
        try:
            self._cnn = _CNNEnsemble(_MODEL_PATHS)
        except ImportError:
            logger.warning(
                "ai.inference module not importable — heuristic-only mode. "
                "Install tensorflow to enable CNN classification."
            )
            self._cnn = None
        return self._cnn


accident_classifier = AccidentClassifier()
