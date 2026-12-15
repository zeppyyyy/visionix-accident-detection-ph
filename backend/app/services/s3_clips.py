"""Uploads accident clips to S3 and generates short-lived playback URLs.

Uses a dedicated, least-privilege credential (AWS_S3_INCIDENT_SCOPE_*) that can
only read/write under `{AWS_S3_INCIDENTS_PREFIX}/` in `{AWS_S3_INCIDENTS_BUCKET}`
— it has no access to any other bucket or prefix.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

_client = None
_tried = False


def _get_client():
    global _client, _tried
    if _tried:
        return _client
    _tried = True
    if not (settings.AWS_S3_INCIDENT_SCOPE_ACCESS_KEY_ID and settings.AWS_S3_INCIDENT_SCOPE_SECRET_ACCESS_KEY):
        logger.warning("[s3_clips] S3 credentials not configured — clip upload disabled")
        return None
    try:
        import boto3  # noqa: PLC0415
        _client = boto3.client(
            "s3",
            region_name=settings.AWS_REGION,
            aws_access_key_id=settings.AWS_S3_INCIDENT_SCOPE_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_S3_INCIDENT_SCOPE_SECRET_ACCESS_KEY,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("[s3_clips] could not create S3 client: %s", exc)
    return _client


def is_configured() -> bool:
    return _get_client() is not None


def object_key(camera_id: str, event_id: int, filename: str) -> str:
    return f"{settings.AWS_S3_INCIDENTS_PREFIX}/{camera_id}/{event_id}_{filename}"


def upload_clip(local_path: Path, key: str) -> bool:
    """Upload the clip at `local_path` to S3 under `key`. Returns True on success."""
    client = _get_client()
    if client is None:
        return False
    try:
        client.upload_file(str(local_path), settings.AWS_S3_INCIDENTS_BUCKET, key,
                            ExtraArgs={"ContentType": "video/mp4"})
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("[s3_clips] upload failed for %s: %s", key, exc)
        return False


def presigned_url(key: str, expires_in: int = 3600) -> Optional[str]:
    client = _get_client()
    if client is None:
        return None
    try:
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.AWS_S3_INCIDENTS_BUCKET, "Key": key},
            ExpiresIn=expires_in,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("[s3_clips] could not presign %s: %s", key, exc)
        return None


def delete_clip(key: str) -> None:
    client = _get_client()
    if client is None:
        return
    try:
        client.delete_object(Bucket=settings.AWS_S3_INCIDENTS_BUCKET, Key=key)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[s3_clips] could not delete %s: %s", key, exc)
