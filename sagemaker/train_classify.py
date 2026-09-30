"""SageMaker Training Job entry point: fine-tune YOLOv11 as a binary
accident / non_accident classifier on the merged Kaggle dataset (real CCTV +
synthetic frames).

Not run yet — code only (IMPLEMENTED_NOT_VERIFIED until launched and checked
against the held-out val split).

Same SageMaker conventions as train_detect.py: input channel "training" maps
to s3://visionix-ml/datasets/merged-classify/ (train/{accident,non_accident},
val/{accident,non_accident} -- Ultralytics classify mode reads the label
straight from the folder name, no data.yaml needed).
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--model", type=str, default="yolo11s-cls.pt")
    p.add_argument("--epochs", type=int, default=50)
    p.add_argument("--imgsz", type=int, default=224)
    p.add_argument("--batch", type=int, default=64)
    p.add_argument("--device", type=str, default="0")
    p.add_argument("--data-dir", type=str, default=os.environ.get("SM_CHANNEL_TRAINING", "."))
    p.add_argument("--model-dir", type=str, default=os.environ.get("SM_MODEL_DIR", "/opt/ml/model"))
    p.add_argument("--output-data-dir", type=str, default=os.environ.get("SM_OUTPUT_DATA_DIR", "/opt/ml/output/data"))
    return p.parse_args()


def main() -> None:
    args = parse_args()
    data_dir = Path(args.data_dir)
    if not (data_dir / "train").exists() or not (data_dir / "val").exists():
        sys.exit(f"expected {data_dir}/train and {data_dir}/val -- check the training channel's S3 prefix")

    model_dir = Path(args.model_dir)
    output_data_dir = Path(args.output_data_dir)
    model_dir.mkdir(parents=True, exist_ok=True)
    output_data_dir.mkdir(parents=True, exist_ok=True)

    run_name = "visionix-classify"
    cmd = [
        "yolo", "classify", "train",
        f"model={args.model}",
        f"data={data_dir}",
        f"epochs={args.epochs}",
        f"imgsz={args.imgsz}",
        f"batch={args.batch}",
        f"device={args.device}",
        f"project={output_data_dir}",
        f"name={run_name}",
        "exist_ok=True",
    ]
    print("[train_classify] running:", " ".join(cmd))
    subprocess.run(cmd, check=True)

    weights_dir = output_data_dir / run_name / "weights"
    best = weights_dir / "best.pt"
    if not best.exists():
        sys.exit(f"training finished but {best} is missing -- check the run's output above for the real failure")
    shutil.copy(best, model_dir / "best.pt")
    print(f"[train_classify] copied {best} -> {model_dir / 'best.pt'}")

    val_cmd = ["yolo", "classify", "val", f"model={best}", f"data={data_dir}",
               f"project={output_data_dir}", "name=visionix-classify-val", "exist_ok=True"]
    print("[train_classify] running:", " ".join(val_cmd))
    subprocess.run(val_cmd, check=True)


if __name__ == "__main__":
    main()
