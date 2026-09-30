"""Launch train_yolov11.py as a SageMaker Training Job (docs/aws/08_SAGEMAKER_YOLOV11_TRAINING.md).

Uses plain boto3, not the `sagemaker` Python SDK -- the SDK's v3 release
(sagemaker==3.x) replaced the old Framework/Estimator API this script
originally used with an LLM-fine-tuning-oriented ModelTrainer/SFTTrainer API
that doesn't fit a generic custom-script job, and several of its submodules
pull in `gevent`, which has no prebuilt Windows wheel for this Python version
and needs a C++ compiler this machine doesn't have. boto3 has none of that:
pure Python, and `create_training_job` is the same stable API every SDK
generation calls internally.

Needs `sagemaker:CreateTrainingJob` + `iam:PassRole` on
visionix-sagemaker-execution on whatever credentials run this, and that role
needs its own S3 + CloudWatch Logs permissions -- see
docs/aws/09_SAGEMAKER_IAM_DATA_SECURITY.md.

Deliberately a Training Job, not a notebook: the instance exists only for the
run's duration and SageMaker terminates it automatically the moment the job
ends or fails, so there's no "left it running" idle-billing risk.

Usage:
    pip install boto3
    python launch_sagemaker_training.py --dataset-version merged-detect
    python launch_sagemaker_training.py --smoke-test --epochs 2   # pipeline sanity check, not real data

S3 layout follows docs/aws/08's convention:
    s3://<bucket>/datasets/<dataset-version>/     -- input (must contain data.yaml)
    s3://<bucket>/training/<job-name>/             -- this job's output (model + logs) and packaged source
Promoting a job's output to s3://<bucket>/models/<model-version>/ is the
separate, human-reviewed "promotion gate" step docs/aws/08 describes
(validation/test metrics reviewed, ONNX export, edge hardware test) -- this
script does not do that automatically.
"""
import argparse
import datetime
import io
import json
import tarfile
import time
from pathlib import Path

import boto3

ROLE_ARN = "arn:aws:iam::509766996989:role/visionix-sagemaker-execution"
REGION = "ap-southeast-1"
BUCKET = "visionix-ml"
# Verified against AWS's own image registry data (sagemaker.core.image_uris.retrieve),
# not guessed -- confirm again if this job type is ever unavailable in this region.
TRAINING_IMAGE = f"763104351884.dkr.ecr.{REGION}.amazonaws.com/pytorch-training:2.3-gpu-py311"

SCRIPTS_DIR = Path(__file__).resolve().parent  # backend/ai/scripts/


def package_source(s3, job_name: str) -> str:
    """Tar this scripts/ directory (train_yolov11.py + requirements.txt, etc.)
    and upload it -- the SageMaker Training Toolkit baked into the container
    downloads and extracts this, then runs the entry point named below."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for f in SCRIPTS_DIR.glob("*.py"):
            tar.add(f, arcname=f.name)
        req = SCRIPTS_DIR / "requirements.txt"
        if req.exists():
            tar.add(req, arcname="requirements.txt")
    buf.seek(0)
    key = f"training/{job_name}/source/sourcedir.tar.gz"
    s3.put_object(Bucket=BUCKET, Key=key, Body=buf.getvalue())
    return f"s3://{BUCKET}/{key}"


def build_hyperparameters(args, submit_dir_s3: str) -> dict:
    """Every value must be a JSON-encoded string -- this is the SageMaker
    Training Toolkit's own convention (unrelated to which SDK generation is
    installed client-side): it json.loads() each value before turning it
    into an SM_HP_<NAME> env var / a `--key value` CLI arg to the entry point."""
    hp = {
        "epochs": args.epochs,
        "imgsz": args.imgsz,
        "batch": args.batch,
        "seed": args.seed,
        "base-model": args.base_model,
        "smoke-test": "true" if args.smoke_test else "false",
        # Reserved keys the training toolkit reads to know what to run:
        "sagemaker_program": "train_yolov11.py",
        "sagemaker_submit_directory": submit_dir_s3,
        "sagemaker_container_log_level": 20,  # logging.INFO
        "sagemaker_region": REGION,
    }
    return {k: json.dumps(v) for k, v in hp.items()}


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
    p.add_argument("--volume-gb", type=int, default=30)
    p.add_argument("--max-runtime-seconds", type=int, default=10800,
                    help="safety cap so a hung job can't run forever -- NOT a training-duration estimate. "
                         "A 20-epoch run on this dataset took ~20 min; a 100-epoch run was still going and "
                         "got killed by the old 3600s (1hr) default at epoch 72. Size this for the epoch "
                         "count you're actually requesting, with real headroom.")
    p.add_argument("--wait", action="store_true", help="poll and print status until the job finishes")
    args = p.parse_args()

    session = boto3.Session(profile_name="visionix-training", region_name=REGION)
    sm = session.client("sagemaker")
    s3 = session.client("s3")

    job_name = f"visionix-yolov11-{datetime.datetime.utcnow():%Y%m%d-%H%M%S}"
    submit_dir_s3 = package_source(s3, job_name)
    print(f"Packaged source -> {submit_dir_s3}")

    input_s3 = f"s3://{BUCKET}/datasets/{args.dataset_version}/"
    # SageMaker appends "<job-name>/output/" to whatever base path is given here,
    # so pass the bucket-level "training/" prefix, not a job-specific one, or the
    # artifact ends up double-nested (training/<job>/output/<job>/output/model.tar.gz).
    output_s3 = f"s3://{BUCKET}/training/"

    sm.create_training_job(
        TrainingJobName=job_name,
        AlgorithmSpecification={"TrainingImage": TRAINING_IMAGE, "TrainingInputMode": "File"},
        RoleArn=ROLE_ARN,
        HyperParameters=build_hyperparameters(args, submit_dir_s3),
        InputDataConfig=[{
            "ChannelName": "training",
            "DataSource": {"S3DataSource": {
                "S3DataType": "S3Prefix", "S3Uri": input_s3, "S3DataDistributionType": "FullyReplicated",
            }},
        }],
        OutputDataConfig={"S3OutputPath": output_s3},
        ResourceConfig={
            "InstanceType": args.instance_type, "InstanceCount": 1, "VolumeSizeInGB": args.volume_gb,
        },
        StoppingCondition={"MaxRuntimeInSeconds": args.max_runtime_seconds},
        Tags=[{"Key": "project", "Value": "visionix"}],
    )

    print(f"Launched {job_name} on {args.instance_type}")
    print(f"  input:  {input_s3}")
    print(f"  output: {output_s3}{job_name}/output/model.tar.gz (once complete)")
    print(f"  image:  {TRAINING_IMAGE}")

    if not args.wait:
        print("Track progress: AWS Console -> SageMaker -> Training jobs -> " + job_name)
        return

    print("Waiting (polling every 30s)...")
    last_status = None
    while True:
        desc = sm.describe_training_job(TrainingJobName=job_name)
        status = desc["TrainingJobStatus"]
        secondary = desc.get("SecondaryStatus", "")
        if status != last_status or secondary:
            print(f"  [{datetime.datetime.utcnow():%H:%M:%S}] {status} - {secondary}")
            last_status = status
        if status in ("Completed", "Failed", "Stopped"):
            if status == "Failed":
                print("FAILURE REASON:", desc.get("FailureReason", "(none given)"))
            print(f"Final status: {status}")
            break
        time.sleep(30)


if __name__ == "__main__":
    main()
