"""Launch a SageMaker Training Job for either fine-tuning track.

Not run yet -- this needs `sagemaker:CreateTrainingJob` (and `iam:PassRole` on
visionix-sagemaker-execution) on whatever AWS credentials run it, neither of
which the assistant currently holds. See sagemaker/README.md before using this.

Usage:
    pip install sagemaker boto3
    python launch_training.py --track detect
    python launch_training.py --track classify

Each run is a standalone SageMaker Training Job: AWS launches the instance,
runs train_detect.py/train_classify.py end to end, uploads the model artifact
to S3, and terminates the instance automatically -- there is no "left running"
failure mode the way there was with the notebook instance. You are billed only
for the seconds the job actually runs.
"""
import argparse
import datetime

import sagemaker
from sagemaker.pytorch import PyTorch

ROLE_ARN = "arn:aws:iam::509766996989:role/visionix-sagemaker-execution"
REGION = "ap-southeast-1"
BUCKET = "visionix-ml"

TRACKS = {
    "detect": {
        "entry_point": "train_detect.py",
        "input_s3": f"s3://{BUCKET}/datasets/merged-detect/",
        "hyperparameters": {"model": "yolo11s.pt", "epochs": 100, "imgsz": 640, "batch": 16},
    },
    "classify": {
        "entry_point": "train_classify.py",
        "input_s3": f"s3://{BUCKET}/datasets/merged-classify/",
        "hyperparameters": {"model": "yolo11s-cls.pt", "epochs": 50, "imgsz": 224, "batch": 64},
    },
}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--track", choices=TRACKS, required=True)
    p.add_argument("--epochs", type=int, default=None, help="override the track's default epoch count")
    p.add_argument("--instance-type", default="ml.g4dn.xlarge")
    p.add_argument("--wait", action="store_true", help="block and stream logs until the job finishes")
    args = p.parse_args()

    cfg = TRACKS[args.track]
    hyperparameters = dict(cfg["hyperparameters"])
    if args.epochs is not None:
        hyperparameters["epochs"] = args.epochs

    session = sagemaker.Session(boto_session=__import__("boto3").Session(region_name=REGION))
    job_name = f"visionix-{args.track}-{datetime.datetime.utcnow():%Y%m%d-%H%M%S}"

    # framework_version/py_version pick a current SageMaker-managed PyTorch
    # training container; if this exact combination has been retired by AWS,
    # `sagemaker.image_uris.retrieve(framework="pytorch", region=REGION,
    # image_scope="training", version=<newer>, instance_type=args.instance_type)`
    # will show what's currently available -- update the two values below
    # rather than guessing.
    estimator = PyTorch(
        entry_point=cfg["entry_point"],
        source_dir=".",  # ships train_detect.py, train_classify.py, requirements.txt together
        role=ROLE_ARN,
        instance_count=1,
        instance_type=args.instance_type,
        framework_version="2.3",
        py_version="py311",
        hyperparameters=hyperparameters,
        output_path=f"s3://{BUCKET}/training-output/{args.track}/",
        base_job_name=f"visionix-{args.track}",
        sagemaker_session=session,
        tags=[{"Key": "project", "Value": "visionix"}],
    )

    print(f"Launching {job_name} ({args.track}) on {args.instance_type}, "
          f"input: {cfg['input_s3']}, hyperparameters: {hyperparameters}")
    estimator.fit(
        inputs={"training": cfg["input_s3"]},
        job_name=job_name,
        wait=args.wait,
    )
    print(f"Submitted. Track progress: AWS Console -> SageMaker -> Training jobs -> {job_name}")
    print(f"Model artifact on completion: s3://{BUCKET}/training-output/{args.track}/{job_name}/output/model.tar.gz")


if __name__ == "__main__":
    main()
