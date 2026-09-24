"""Export a trained Keras model to ONNX and/or TFLite formats.

Usage (from backend/ directory)::

    # Export to both ONNX and TFLite
    python -m ai.scripts.export \\
        --model   ai/checkpoints/accident_classifier_final \\
        --formats onnx tflite \\
        --output  ai/exports

    # ONNX only (no TF needed at inference time)
    python -m ai.scripts.export --formats onnx

    # TFLite with INT8 quantisation for edge deployment
    python -m ai.scripts.export \\
        --formats tflite \\
        --quantize \\
        --calib-dir ai/data/accident-detection-from-cctv-footage/train/Accident
"""
from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

logger = logging.getLogger(__name__)


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Export the Visionix accident CNN to ONNX / TFLite.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument(
        "--model",
        type=Path,
        default=Path("ai/checkpoints/accident_classifier_final"),
    )
    p.add_argument(
        "--formats",
        nargs="+",
        choices=["onnx", "tflite"],
        default=["onnx"],
        metavar="FORMAT",
    )
    p.add_argument("--output",     type=Path,  default=Path("ai/exports"))
    p.add_argument("--input-size", type=int,   default=224)
    p.add_argument("--batch-size", type=int,   default=1,
                   help="Batch size for ONNX export (1 = fixed-batch, -1 = dynamic)")
    p.add_argument("--opset",      type=int,   default=17)
    p.add_argument("--quantize",   action="store_true",
                   help="Apply INT8 quantisation for TFLite export")
    p.add_argument("--calib-dir",  type=Path,  default=None,
                   help="Calibration images for INT8 TFLite quantisation")
    p.add_argument("--validate",   action="store_true",
                   help="Run a dummy inference on the exported ONNX model")
    return p.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
    )

    if not args.model.exists():
        logger.error("Model not found: %s", args.model)
        return 1

    args.output.mkdir(parents=True, exist_ok=True)
    name = args.model.name
    h = w = args.input_size

    if "onnx" in args.formats:
        from ai.inference.onnx_exporter import export_to_onnx, validate_onnx  # noqa: PLC0415

        onnx_path = args.output / f"{name}.onnx"
        batch = None if args.batch_size < 0 else args.batch_size
        shape = (batch, h, w, 3)

        export_to_onnx(
            model_path=args.model,
            output_path=onnx_path,
            input_shape=shape,
            opset=args.opset,
        )
        if args.validate:
            logger.info("Validating ONNX export …")
            validate_onnx(onnx_path, input_shape=(1, h, w, 3))
            logger.info("ONNX validation passed.")

    if "tflite" in args.formats:
        from ai.inference.onnx_exporter import export_to_tflite  # noqa: PLC0415

        suffix = "_int8" if args.quantize else "_fp32"
        tflite_path = args.output / f"{name}{suffix}.tflite"
        export_to_tflite(
            model_path=args.model,
            output_path=tflite_path,
            quantize=args.quantize,
            representative_dataset_dir=args.calib_dir,
        )

    logger.info("Export complete. Outputs in: %s", args.output.resolve())
    return 0


if __name__ == "__main__":
    sys.exit(main())
