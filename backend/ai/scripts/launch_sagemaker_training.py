"""Launch train_yolov11.py as a SageMaker Training Job (docs/aws/08_SAGEMAKER_YOLOV11_TRAINING.md).

Not run yet -- needs `sagemaker:CreateTrainingJob` + `iam:PassRole` on
visionix-sagemaker-execution on whatever credentials run this (see
docs/aws/09_SAGEMAKER_IAM_DATA_SECURITY.md for the execution role's own
required permissions -- dataset/output S3 prefixes, CloudWatch Logs).

Deliberately a Training Job, not a notebook: the instance exists only for the
run's duration and SageMaker terminates it automatically the moment the job
ends or fails, so there's no "left it running" idle-billing risk.

Usage:
    pip install sagemaker boto3
    python launch_sagemaker_training.py --dataset-version merged-detect
    python launch_sagemaker_training.py --dataset-version merged-detect --smoke-test

S3 layout follows docs/aws/08's convention:
    s3://<bucket>/datasets/<dataset-version>/     -- input (must contain data.yaml)
    s3://<bucket>/training/<job-name>/             -- this job's output (model + logs)
Promoting a job's output to s3://<bucket>/models/<model-version>/ is the
separate, human-reviewed "promotion gate" step docs/aws/08 describes
(validation/test metrics reviewed, ONNX export, edge hardware test) -- this
script does not do that automatically.
"""
import argparse
import datetime

import sagemaker
from sagemaker.pytorch import PyTorch

ROLE_ARN = "arn:aws:iam::509766996989:role/visionix-sagemaker-execution"
REGION = "ap-southeast-1"
BUCKET = "visionix-ml"


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--dataset-version", default="merged-detect",
                    help="S3 prefix under datasets/ -- must contain data.yaml (train/valid/test)")
    p.add_argument("--base-model", default="yolo11n.pt", help="matches train_yolov11.py's own default")
    p.add_argument("--epochs", type=int, default=100)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--smoke-test", action="store_true",
                    help="train on Ultralytics' bundled COCO128 sample to validate the pipeline "
                         "mechanics only -- see train_yolov11.py's own docstring before using this")
    p.add_argument("--instance-type", default="ml.g4dn.xlarge")
    p.add_argument("--wait", action="store_true", help="block and stream logs until the job finishes")
    args = p.parse_args()

    hyperparameters = {
        "base-model": args.base_model,
        "epochs": args.epochs,
        "imgsz": args.imgsz,
        "batch": args.batch,
        "seed": args.seed,
        "smoke-test": "true" if args.smoke_test else "false",  # train_yolov11.py expects a string, not a bare flag
    }

    # default_bucket=BUCKET keeps the packaged source_dir upload (and everything
    # else this launch does) inside visionix-ml, matching the IAM scoping already
    # in place for this project rather than SageMaker's auto-created default bucket.
    session = sagemaker.Session(
        boto_session=__import__("boto3").Session(region_name=REGION),
        default_bucket=BUCKET,
    )
    job_name = f"visionix-yolov11-{datetime.datetime.utcnow():%Y%m%d-%H%M%S}"

    # framework_version/py_version pick a current SageMaker-managed PyTorch training
    # container; if this exact combination has been retired by AWS,
    # sagemaker.image_uris.retrieve(framework="pytorch", region=REGION,
    # image_scope="training", version=<newer>, instance_type=args.instance_type)
    # shows what's currently available -- update the two values below rather than guessing.
    estimator = PyTorch(
        entry_point="train_yolov11.py",
        source_dir=".",  # this directory: train_yolov11.py + requirements.txt ship together
        role=ROLE_ARN,
        instance_count=1,
        instance_type=args.instance_type,
        framework_version="2.3",
        py_version="py311",
        hyperparameters=hyperparameters,
        output_path=f"s3://{BUCKET}/training/",
        base_job_name="visionix-yolov11",
        sagemaker_session=session,
        tags=[{"Key": "project", "Value": "visionix"}],
    )

    input_s3 = f"s3://{BUCKET}/datasets/{args.dataset_version}/"
    print(f"Launching {job_name} on {args.instance_type}")
    print(f"  input:  {input_s3}")
    print(f"  output: s3://{BUCKET}/training/{job_name}/output/model.tar.gz")
    print(f"  hyperparameters: {hyperparameters}")
    estimator.fit(inputs={"training": input_s3}, job_name=job_name, wait=args.wait)
    print(f"Submitted. Track progress: AWS Console -> SageMaker -> Training jobs -> {job_name}")


if __name__ == "__main__":
    main()
