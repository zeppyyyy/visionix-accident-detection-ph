"""Kinesis Video Streams signaling-channel provisioning.

One channel per camera, created automatically when the camera is added
(docs/aws/07_KVS_WEBRTC_REMOTE_VIEWING.md prefers one-per-camera). This module
only ever touches control-plane channel metadata — it never publishes or
consumes media, and a failure here must never stop camera creation or any
local pipeline (docs/aws/02_KINESIS_VIDEO_STREAMS.md: "KVS failure must not
stop local RTSP, local AI, local recording").
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

CHANNEL_TTL_SECONDS = 60


@dataclass
class KvsChannelResult:
    status: str                    # created | exists | failed | skipped
    arn: Optional[str] = None
    error: Optional[str] = None


def _client():
    """Build a boto3 kinesisvideo client, or None if AWS isn't configured.

    Importing boto3 lazily so the rest of the app works even before it's
    installed — this module is additive, not a hard dependency of the app.
    """
    if not settings.AWS_KVS_PRODUCER_ACCESS_KEY_ID or not settings.AWS_KVS_PRODUCER_SECRET_ACCESS_KEY:
        return None
    try:
        import boto3  # noqa: PLC0415
    except ImportError:
        logger.warning("[kvs] boto3 not installed — skipping signaling channel provisioning")
        return None
    return boto3.client(
        "kinesisvideo",
        region_name=settings.AWS_REGION,
        aws_access_key_id=settings.AWS_KVS_PRODUCER_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_KVS_PRODUCER_SECRET_ACCESS_KEY,
    )


def _tag_channel(client, arn: str, camera_id: str) -> None:
    """Best-effort — tags are cost-allocation/organization, not functional.
    A missing kinesisvideo:TagResource permission must never fail channel
    creation itself.
    """
    try:
        client.tag_resource(
            ResourceARN=arn,
            Tags=[
                {"Key": "project", "Value": "visionix"},
                {"Key": "environment", "Value": "prod"},
                {"Key": "camera_id", "Value": camera_id},
            ],
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("[kvs] channel %s created but tagging failed: %s", arn, exc)


def ensure_signaling_channel(camera_id: str) -> KvsChannelResult:
    """Create (or find, if it already exists) the KVS signaling channel for a camera.

    Idempotent and never raises — every failure path returns a KvsChannelResult
    with status="failed" and a short error string instead of propagating.
    """
    client = _client()
    if client is None:
        return KvsChannelResult(status="skipped", error="AWS KVS credentials not configured")

    channel_name = f"visionix-{camera_id}"

    try:
        # Tags are deliberately NOT passed inline here — AWS requires a
        # separate tagging permission (kinesisvideo:TagResource) to accept
        # Tags on the create call itself, confirmed by testing against the
        # real account. Create first (works with the minimal Create/Delete
        # permission already granted), then tag as its own best-effort step
        # below so a missing tag permission never blocks channel creation.
        resp = client.create_signaling_channel(
            ChannelName=channel_name,
            ChannelType="SINGLE_MASTER",
            SingleMasterConfiguration={"MessageTtlSeconds": CHANNEL_TTL_SECONDS},
        )
        arn = resp["ChannelARN"]
        logger.info("[kvs] created signaling channel %s -> %s", channel_name, arn)
        _tag_channel(client, arn, camera_id)
        return KvsChannelResult(status="created", arn=arn)

    except client.exceptions.ResourceInUseException:
        # Channel already exists (e.g. camera re-added after deletion, or a
        # retry) — look it up instead of failing.
        try:
            desc = client.describe_signaling_channel(ChannelName=channel_name)
            arn = desc["ChannelInfo"]["ChannelARN"]
            logger.info("[kvs] channel %s already exists -> %s", channel_name, arn)
            return KvsChannelResult(status="exists", arn=arn)
        except Exception as exc:  # noqa: BLE001
            logger.warning("[kvs] channel %s exists but describe failed: %s", channel_name, exc)
            return KvsChannelResult(status="failed", error=str(exc)[:300])

    except Exception as exc:  # noqa: BLE001
        # Covers AccessDenied, throttling, network errors, missing botocore
        # exception classes, etc. — deliberately broad: this must never raise
        # into the camera-creation request.
        logger.warning("[kvs] failed to create channel %s: %s", channel_name, exc)
        return KvsChannelResult(status="failed", error=str(exc)[:300])


def delete_signaling_channel(camera_id: str, channel_arn: Optional[str] = None) -> None:
    """Best-effort cleanup when a camera is removed. Never raises — a failed
    delete here just leaves an orphaned channel for manual cleanup later,
    which is a cost/hygiene issue, not a correctness one.

    `delete_signaling_channel` takes a ChannelARN, not a name — pass the arn
    already on the camera record if you have it, otherwise this looks it up.
    """
    client = _client()
    if client is None:
        return
    channel_name = f"visionix-{camera_id}"
    try:
        arn = channel_arn
        if not arn:
            desc = client.describe_signaling_channel(ChannelName=channel_name)
            arn = desc["ChannelInfo"]["ChannelARN"]
        client.delete_signaling_channel(ChannelARN=arn)
        logger.info("[kvs] deleted signaling channel %s (%s)", channel_name, arn)
    except client.exceptions.ResourceNotFoundException:
        pass  # already gone — nothing to clean up
    except Exception as exc:  # noqa: BLE001
        logger.warning("[kvs] failed to delete channel %s: %s", channel_name, exc)
