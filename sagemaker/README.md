# SageMaker training scripts

Status: **NOT_STARTED** (written, compile-checked locally, never launched against real AWS — nothing here has been run, so no accuracy/metric claim exists yet).

Two independent fine-tunes, matching the two shapes the actual datasets turned out to be (see `docs/superpowers/plans/` conversation history — the Kaggle sources are plain classification images, the Roboflow sources are bounding-box detections):

- **`train_detect.py`** — YOLOv11 object detector, 6 vehicle classes (Bus, Car, Jeep, Motor, Tricycle, Van). Reads `s3://visionix-ml/datasets/merged-detect/` (data.yaml + train/valid/test).
- **`train_classify.py`** — YOLOv11 classifier, accident vs. non_accident. Reads `s3://visionix-ml/datasets/merged-classify/` (train/val, one folder per class).

Both are launched as **SageMaker Training Jobs** (`launch_training.py`), not run inside a notebook. This is a deliberate cost decision: a Training Job's instance exists only for the run's duration and AWS terminates it automatically the moment the job finishes or fails — there is no "left it running" billing risk the way there was with the notebook instance we found idle for 5 days.

## What's still needed before this can actually run

1. **IAM permission to launch a job.** Whatever AWS credentials run `launch_training.py` need:
   - `sagemaker:CreateTrainingJob`, `sagemaker:DescribeTrainingJob`, `sagemaker:StopTrainingJob` (and `AddTags`) on training jobs named `visionix-*`.
   - `iam:PassRole` on `arn:aws:iam::509766996989:role/visionix-sagemaker-execution` (required so SageMaker can assume that role on your behalf — this is a separate permission from anything the role itself grants).
   - `s3:GetObject`/`s3:ListBucket` isn't needed by the launcher itself (only by the training container, via the execution role) — but the launcher does `s3:PutObject` to upload the packaged `source_dir` (this script folder) to a SageMaker-managed S3 location.

2. **Confirm the execution role can actually do the job.** `visionix-sagemaker-execution` exists with the right trust policy (verified), but nobody has confirmed it has the *permissions* a training job needs:
   - `s3:GetObject`/`s3:ListBucket` on `visionix-ml` (to read the dataset and download the packaged source, and to write `training-output/` and the model artifact back).
   - `logs:CreateLogGroup`/`CreateLogStream`/`PutLogEvents` (CloudWatch Logs — without this the job still runs but you can't see any output, including failures).
   - Typically satisfied by attaching AWS's managed `AmazonSageMakerFullAccess`, or a tighter custom policy scoped to `visionix-ml` and the `visionix-*` log group prefix. **Verify this before the first real launch** — an under-permissioned role fails the job a few minutes in with an access-denied error, not at launch time.

3. **`pip install sagemaker boto3`** in whatever environment runs `launch_training.py` (not needed inside the training container — SageMaker's PyTorch DLC already has boto3; `requirements.txt` in this folder installs `ultralytics` there).

## Running it

```bash
pip install sagemaker boto3
python launch_training.py --track detect      # vehicle detector
python launch_training.py --track classify    # accident classifier
```

Add `--wait` to block and stream CloudWatch logs to your terminal; without it, the script submits the job and returns immediately (check progress in the AWS Console → SageMaker → Training jobs, or `aws sagemaker describe-training-job --training-job-name <name>`).

## Cost

`ml.g4dn.xlarge` is billed per second while the job runs. Detection (100 epochs, ~5k train images) and classification (50 epochs, ~30k train images) are both first-run estimates, not measured — the actual wall-clock time (and therefore cost) is unverified until a real run completes. Stop a runaway job with `aws sagemaker stop-training-job --training-job-name <name>` if it's taking far longer than expected.

## After a run completes

The model artifact lands at `s3://visionix-ml/training-output/<track>/<job-name>/output/model.tar.gz` (contains `best.pt`, plus `data.yaml` for the detector). Validation metrics from the held-out split are in the job's CloudWatch logs and under `s3://visionix-ml/training-output/<track>/<job-name>/output/output.tar.gz` (the `visionix-<track>-val/` run directory `train_detect.py`/`train_classify.py` produce). Report the real numbers from that run — don't estimate or assume accuracy before it exists.

## Not yet handled by these scripts

- The Hugging Face severity/deformation dataset (`s3://visionix-ml/datasets/huggingface-car-accidents-deformation/`) is still a raw, unextracted `.rar` — no track uses it yet. Extracting it needs `unrar` (a one-line `apt-get install unrar` inside a Linux training/processing job; this Windows machine has no unrar tool).
- Deploying either trained model to a SageMaker endpoint or exporting it for the backend's own inference pipeline — out of scope for this folder, which only covers training.
