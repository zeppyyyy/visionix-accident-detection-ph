"""SageMaker entry point — YOLOv11 fine-tuning (docs/aws/08_SAGEMAKER_YOLOV11_TRAINING.md).

This is NOT run locally like train.py/evaluate.py (the CNN classifier's
scripts) — SageMaker invokes it inside the training container as::

    python train_yolov11.py --epochs 100 --imgsz 640 --batch 16 ...

Hyperparameters passed to the SDK's `PyTorch(hyperparameters={...})` arrive
here as CLI flags. SageMaker also sets these env vars automatically:

    SM_CHANNEL_TRAINING  — local path where the S3 "training" channel's data
                            was downloaded to inside the container
    SM_MODEL_DIR         — SageMaker uploads whatever gets written here to
                            the job's S3 output_path as the model artifact

## Dataset format — read this before running for real

YOLOv11 needs a proper **object-detection** dataset: images plus YOLO-format
bounding-box label files, laid out as Ultralytics expects::

    <root>/
      data.yaml              # names: [car, motorcycle, ...], train:/val: paths
      images/train/*.jpg
      images/val/*.jpg
      labels/train/*.txt     # one line per box: class cx cy w h (normalized)
      labels/val/*.txt

`datasets/combined/{Accident,Non Accident}/` in this repo is a
**classification** dataset (whole images labelled Accident/Non-Accident,
used by the separate Keras CNN in backend/ai/ — see backend/ai/training/) —
it has no bounding-box labels and is not usable here. If SM_CHANNEL_TRAINING
doesn't contain a data.yaml, this script fails immediately with a clear error
instead of quietly training on the wrong thing or fabricating a result.

## Smoke-testing the pipeline before you have real data

Pass --smoke-test to train on Ultralytics' bundled COCO128 sample instead —
this proves the SageMaker mechanics (container, S3 round-trip, artifact
upload) work end-to-end. It is NOT a substitute for real Philippine
road-scene training data and nothing from a smoke-test run should be
promoted past docs/aws/08's promotion gate.
"""
from __future__ import annotations

import argparse
import logging
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Fine-tune YOLOv11 for Visionix vehicle/accident detection.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--base-model", default="yolo11n.pt",
                    help="Ultralytics base weights to fine-tune from")
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument(
        "--data-dir",
        type=Path,
        default=Path(os.environ.get("SM_CHANNEL_TRAINING", "/opt/ml/input/data/training")),
        help="Dataset root (must contain data.yaml) — defaults to SageMaker's training channel",
    )
    p.add_argument(
        "--model-dir",
        type=Path,
        default=Path(os.environ.get("SM_MODEL_DIR", "/opt/ml/model")),
        help="Where to write the final artifact — SageMaker uploads this to S3 automatically",
    )
    p.add_argument(
        # SageMaker passes hyperparameters as `--key value` (never a bare
        # flag with no value), so this takes a string rather than being a
        # store_true switch — hyperparameters={"smoke-test": "true"} in the
        # notebook, not hyperparameters={"smoke-test": None}.
        "--smoke-test",
        type=str,
        default="false",
        help="\"true\" to ignore --data-dir and train on Ultralytics' bundled COCO128 "
             "sample instead, to validate the SageMaker pipeline mechanics only",
    )
    args = p.parse_args(argv)
    args.smoke_test = args.smoke_test.strip().lower() == "true"
    return args


def _resolve_data_yaml(data_dir: Path, smoke_test: bool) -> str:
    if smoke_test:
        logger.warning(
            "--smoke-test: training on COCO128, NOT Visionix data. This validates the "
            "pipeline only — do not treat its metrics as a real result."
        )
        return "coco128.yaml"  # ships with ultralytics; auto-downloaded on first use

    data_yaml = data_dir / "data.yaml"
    if not data_yaml.is_file():
        raise FileNotFoundError(
            f"No data.yaml found under {data_dir}. This script expects a YOLO-format "
            "object-detection dataset (images/ + labels/ + data.yaml) — see this file's "
            "module docstring. `datasets/combined/` in this repo is classification data "
            "for the separate CNN model and will not work here. Run with --smoke-test to "
            "validate the pipeline mechanics on a public sample dataset instead."
        )
    return str(data_yaml)


def main(argv=None) -> None:
    args = parse_args(argv)

    from ultralytics import YOLO  # noqa: PLC0415 — only needed once args are parsed

    data_yaml = _resolve_data_yaml(args.data_dir, args.smoke_test)

    logger.info("Loading base model %s", args.base_model)
    model = YOLO(args.base_model)

    logger.info(
        "Starting training: data=%s epochs=%d imgsz=%d batch=%d seed=%d",
        data_yaml, args.epochs, args.imgsz, args.batch, args.seed,
    )
    results = model.train(
        data=data_yaml,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        seed=args.seed,
        project=str(args.model_dir),
        name="visionix-yolov11",
        exist_ok=True,
        # Augmentation: mosaic and mixup add variety for small datasets; the rest mimic camera
        # angle, lighting and zoom differences between sites.
        mosaic=1.0,
        mixup=0.15,
        close_mosaic=10,
        fliplr=0.5,
        degrees=5.0,
        translate=0.1,
        scale=0.5,
        hsv_h=0.015,
        hsv_s=0.7,
        hsv_v=0.4,
    )
    logger.info("Training complete: %s", results.save_dir)

    # Ultralytics already writes weights under model_dir/visionix-yolov11/weights/*.pt —
    # SageMaker uploads everything under SM_MODEL_DIR to S3 as this job's model artifact,
    # no separate copy step needed.


if __name__ == "__main__":
    main()
