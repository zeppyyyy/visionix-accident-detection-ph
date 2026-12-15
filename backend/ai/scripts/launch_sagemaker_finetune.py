"""Launch finetune_accident_classifier.py as a SageMaker Training Job.

Same pattern as launch_sagemaker_training.py (plain boto3, visionix-training
profile, visionix-sagemaker-execution role) but on a cheap CPU instance --
this job fine-tunes a small CNN head on ~200 images, not a GPU-scale job.

Usage:
    python launch_sagemaker_finetune.py --export-dir D:/pip_tmp/sagemaker_export --wait
"""
import argparse
import datetime
import io
import tarfile
import time
from pathlib import Path

import boto3

ROLE_ARN = "arn:aws:iam::509766996989:role/visionix-sagemaker-execution"
REGION = "ap-southeast-1"
BUCKET = "visionix-ml"
# Verified against AWS's own docs (train-remote-decorator-container.html) --
# CPU TensorFlow DLC, not guessed.
TRAINING_IMAGE = f"763104351884.dkr.ecr.{REGION}.amazonaws.com/tensorflow-training:2.12.0-cpu-py310-ubuntu20.04-sagemaker"

SCRIPTS_DIR = Path(__file__).resolve().parent  # backend/ai/scripts/


def package_source(s3, job_name: str) -> str:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        tar.add(SCRIPTS_DIR / "finetune_accident_classifier.py", arcname="finetune_accident_classifier.py")
        req = SCRIPTS_DIR / "finetune_requirements.txt"
        if req.exists():
            tar.add(req, arcname="requirements.txt")
    buf.seek(0)
    key = f"training/{job_name}/source/sourcedir.tar.gz"
    s3.put_object(Bucket=BUCKET, Key=key, Body=buf.getvalue())
    return f"s3://{BUCKET}/{key}"


def upload_export_dir(s3, export_dir: Path, job_name: str) -> str:
    prefix = f"datasets/accident-finetune/{job_name}/"
    n = 0
    for f in export_dir.rglob("*"):
        if f.is_file():
            key = prefix + str(f.relative_to(export_dir)).replace("\\", "/")
            s3.upload_file(str(f), BUCKET, key)
            n += 1
    print(f"uploaded {n} files -> s3://{BUCKET}/{prefix}")
    return f"s3://{BUCKET}/{prefix}"


def build_hyperparameters(submit_dir_s3: str) -> dict:
    import json
    hp = {
        "sagemaker_program": "finetune_accident_classifier.py",
        "sagemaker_submit_directory": submit_dir_s3,
        "sagemaker_container_log_level": 20,
        "sagemaker_region": REGION,
    }
    return {k: json.dumps(v) for k, v in hp.items()}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--export-dir", required=True, help="local dir from export_for_sagemaker.py (model/ + data/)")
    p.add_argument("--instance-type", default="ml.m5.xlarge")
    p.add_argument("--volume-gb", type=int, default=10)
    p.add_argument("--max-runtime-seconds", type=int, default=2400)
    p.add_argument("--wait", action="store_true")
    args = p.parse_args()

    session = boto3.Session(profile_name="visionix-training", region_name=REGION)
    sm = session.client("sagemaker")
    s3 = session.client("s3")

    job_name = f"visionix-accident-finetune-{datetime.datetime.utcnow():%Y%m%d-%H%M%S}"
    submit_dir_s3 = package_source(s3, job_name)
    print(f"Packaged source -> {submit_dir_s3}")

    input_s3 = upload_export_dir(s3, Path(args.export_dir), job_name)
    output_s3 = f"s3://{BUCKET}/training/"

    sm.create_training_job(
        TrainingJobName=job_name,
        AlgorithmSpecification={"TrainingImage": TRAINING_IMAGE, "TrainingInputMode": "File"},
        RoleArn=ROLE_ARN,
        HyperParameters=build_hyperparameters(submit_dir_s3),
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
        # SageMaker auto-enables the Debugger/Profiler hook by default, which
        # tries to import torch as part of generic framework auto-detection.
        # This container has no torch, and with TensorFlow pip-upgraded via
        # requirements.txt (see finetune_requirements.txt) that probe's
        # exception-handling path itself throws, crashing the job before our
        # entry point even runs. Disabling it is the documented fix for this
        # exact failure mode.
        ProfilerConfig={"DisableProfiler": True},
    )

    print(f"Launched {job_name} on {args.instance_type}")
    print(f"  input:  {input_s3}")
    print(f"  output: {output_s3}{job_name}/output/model.tar.gz (once complete)")
    print(f"  image:  {TRAINING_IMAGE}")

    if not args.wait:
        print("Track progress: AWS Console -> SageMaker -> Training jobs -> " + job_name)
        return

    print("Waiting (polling every 20s)...")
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
        time.sleep(20)


if __name__ == "__main__":
    main()
