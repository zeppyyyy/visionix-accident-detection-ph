"""Export trained Keras models to ONNX and TFLite for optimised inference.

ONNX enables deployment via onnxruntime (CPU-optimised, no TF dependency).
TFLite enables edge deployment on Raspberry Pi / Jetson Nano.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Tuple

logger = logging.getLogger(__name__)


# ── ONNX export ───────────────────────────────────────────────────────────────

def export_to_onnx(
    model_path: Path,
    output_path: Path,
    input_shape: Tuple[int, int, int, int] = (1, 224, 224, 3),
    opset: int = 17,
) -> Path:
    """Convert a TF SavedModel to ONNX format.

    Requirements::

        pip install tf2onnx onnx

    Args:
        model_path:   Path to the TF SavedModel directory.
        output_path:  Output .onnx file path.
        input_shape:  (batch, H, W, C) — use batch=1 for fixed-batch export.
        opset:        ONNX opset version (17 = latest stable as of 2024).

    Returns:
        Path to the written .onnx file.
    """
    try:
        import tf2onnx  # noqa: PLC0415
        import tensorflow as tf  # noqa: PLC0415
    except ImportError as exc:
        raise ImportError(
            "tf2onnx not installed. Run: pip install tf2onnx onnx"
        ) from exc

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    logger.info("Loading model from %s …", model_path)
    model = tf.keras.models.load_model(str(model_path))

    logger.info("Converting to ONNX (opset=%d) …", opset)
    input_sig = [
        tf.TensorSpec(shape=input_shape, dtype=tf.float32, name="input_image")
    ]

    model_proto, _ = tf2onnx.convert.from_keras(
        model,
        input_signature=input_sig,
        opset=opset,
        output_path=str(output_path),
    )

    size_mb = output_path.stat().st_size / 1024 / 1024
    logger.info("ONNX model saved to %s (%.1f MB)", output_path, size_mb)
    return output_path


def validate_onnx(model_path: Path, input_shape: Tuple[int, int, int, int] = (1, 224, 224, 3)) -> float:
    """Run a dummy inference through the ONNX model and return the output value.

    Useful for sanity-checking the exported model before deployment.
    """
    try:
        import onnxruntime as ort  # noqa: PLC0415
        import numpy as np  # noqa: PLC0415
    except ImportError as exc:
        raise ImportError("onnxruntime not installed. Run: pip install onnxruntime") from exc

    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    dummy   = np.random.rand(*input_shape).astype(np.float32)
    inp_name = session.get_inputs()[0].name
    out_name = session.get_outputs()[0].name

    result = session.run([out_name], {inp_name: dummy})[0]
    logger.info("ONNX validation passed — dummy output: %s", result)
    return float(result.flatten()[0])


# ── TFLite export ─────────────────────────────────────────────────────────────

def export_to_tflite(
    model_path: Path,
    output_path: Path,
    *,
    quantize: bool = True,
    representative_dataset_dir: Path | None = None,
) -> Path:
    """Convert a TF SavedModel to TFLite (with optional INT8 post-training quantisation).

    Args:
        model_path:                  TF SavedModel directory.
        output_path:                 Output .tflite file path.
        quantize:                    Apply full-integer quantisation (smaller, faster on edge).
        representative_dataset_dir:  Directory of sample images for INT8 calibration.
                                     Required when quantize=True. Falls back to dynamic-range
                                     quantisation if not provided.

    Returns:
        Path to the written .tflite file.
    """
    import tensorflow as tf  # noqa: PLC0415

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    converter = tf.lite.TFLiteConverter.from_saved_model(str(model_path))

    if quantize:
        import cv2  # noqa: PLC0415
        import numpy as np  # noqa: PLC0415

        converter.optimizations = [tf.lite.Optimize.DEFAULT]

        if representative_dataset_dir and Path(representative_dataset_dir).exists():
            image_paths = list(Path(representative_dataset_dir).rglob("*.jpg"))[:200]

            def representative_dataset():
                for p in image_paths:
                    img = cv2.imread(str(p))
                    if img is None:
                        continue
                    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                    img = cv2.resize(img, (224, 224)).astype(np.float32) / 255.0
                    yield [img[np.newaxis]]

            converter.representative_dataset = representative_dataset
            converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
            converter.inference_input_type  = tf.uint8
            converter.inference_output_type = tf.uint8
            logger.info("INT8 quantisation with %d calibration images.", len(image_paths))
        else:
            logger.info("Dynamic-range quantisation (no calibration dataset provided).")

    tflite_model = converter.convert()
    output_path.write_bytes(tflite_model)

    size_mb = len(tflite_model) / 1024 / 1024
    logger.info("TFLite model saved to %s (%.2f MB)", output_path, size_mb)
    return output_path


# ── ONNXRuntime inference helper (for production without TF) ──────────────────

class ONNXClassifier:
    """Lightweight accident classifier backed by an ONNX model.

    Uses onnxruntime — no TensorFlow required at inference time.
    Useful for Dockerised deployments that don't need the full TF stack.
    """

    def __init__(self, model_path: Path, threshold: float = 0.5) -> None:
        try:
            import onnxruntime as ort  # noqa: PLC0415
        except ImportError as exc:
            raise ImportError("pip install onnxruntime") from exc

        self._threshold = threshold
        self._session = ort.InferenceSession(
            str(model_path),
            providers=["CUDAExecutionProvider", "CPUExecutionProvider"],
        )
        self._inp_name = self._session.get_inputs()[0].name
        self._out_name = self._session.get_outputs()[0].name
        logger.info("ONNXClassifier loaded from %s", model_path)

    def predict(self, image: "np.ndarray") -> float:
        """Run inference on a pre-processed float32 (H, W, 3) image in [0, 1].

        Returns accident probability as a float.
        """
        import numpy as np  # noqa: PLC0415
        batch = image[np.newaxis].astype(np.float32)
        result = self._session.run([self._out_name], {self._inp_name: batch})[0]
        return float(result.flatten()[0])
