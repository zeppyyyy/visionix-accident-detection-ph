"""SageMaker Training Job entry point: fine-tune YOLOv11 for vehicle detection
(Bus, Car, Jeep, Motor, Tricycle, Van) on the merged Roboflow dataset.

Not run yet — this is code only (IMPLEMENTED_NOT_VERIFIED until launched against
real AWS and checked against a held-out split).

SageMaker conventions this script relies on (set by the training container,
not by us):
  - Input data channel "training" is downloaded to $SM_CHANNEL_TRAINING before
    this script starts (maps to s3://visionix-ml/datasets/merged-detect/,
    which already contains data.yaml + train/valid/test — see launch_detect.py).
  - Hyperparameters passed to the Estimator arrive as CLI flags (SageMaker's
    generic PyTorch estimator invokes this script with --key value per
    hyperparameter).
  - Trained weights must end up under $SM_MODEL_DIR (default /opt/ml/model)
    to be packaged into model.tar.gz and uploaded to the job's output S3 path
    automatically when the job finishes.
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--model", type=str, default="yolo11s.pt")
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--device", type=str, default="0")  # SageMaker's single GPU
    # SageMaker sets these env vars; the defaults let the script run locally too.
    p.add_argument("--data-dir", type=str, default=os.environ.get("SM_CHANNEL_TRAINING", "."))
    p.add_argument("--model-dir", type=str, default=os.environ.get("SM_MODEL_DIR", "/opt/ml/model"))
    p.add_argument("--output-data-dir", type=str, default=os.environ.get("SM_OUTPUT_DATA_DIR", "/opt/ml/output/data"))
    return p.parse_args()


def main() -> None:
    args = parse_args()
    data_dir = Path(args.data_dir)
    data_yaml = data_dir / "data.yaml"
    if not data_yaml.exists():
        sys.exit(f"data.yaml not found at {data_yaml} -- check the training channel's S3 prefix")

    model_dir = Path(args.model_dir)
    output_data_dir = Path(args.output_data_dir)
    model_dir.mkdir(parents=True, exist_ok=True)
    output_data_dir.mkdir(parents=True, exist_ok=True)

    run_name = "visionix-detect"
    cmd = [
        "yolo", "detect", "train",
        f"model={args.model}",
        f"data={data_yaml}",
        f"epochs={args.epochs}",
        f"imgsz={args.imgsz}",
        f"batch={args.batch}",
        f"device={args.device}",
        f"project={output_data_dir}",
        f"name={run_name}",
        "exist_ok=True",
    ]
    print("[train_detect] running:", " ".join(cmd))
    subprocess.run(cmd, check=True)

    # Ultralytics writes weights to <project>/<name>/weights/{best,last}.pt --
    # copy the best checkpoint (and its own data.yaml, for provenance) into
    # SM_MODEL_DIR so SageMaker packages it as this job's model artifact.
    weights_dir = output_data_dir / run_name / "weights"
    best = weights_dir / "best.pt"
    if not best.exists():
        sys.exit(f"training finished but {best} is missing -- check the run's output above for the real failure")
    shutil.copy(best, model_dir / "best.pt")
    shutil.copy(data_yaml, model_dir / "data.yaml")
    print(f"[train_detect] copied {best} -> {model_dir / 'best.pt'}")

    # Validate on the held-out split and keep the metrics summary with the model,
    # so accuracy claims are backed by a real run, not asserted after the fact.
    val_cmd = ["yolo", "detect", "val", f"model={best}", f"data={data_yaml}",
               f"project={output_data_dir}", "name=visionix-detect-val", "exist_ok=True"]
    print("[train_detect] running:", " ".join(val_cmd))
    subprocess.run(val_cmd, check=True)


if __name__ == "__main__":
    main()
