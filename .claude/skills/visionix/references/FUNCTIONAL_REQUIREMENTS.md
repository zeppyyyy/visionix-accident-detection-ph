# Functional Requirements

## Camera/media

- **FR-CAM-001** Configure authorized RTSP IP cameras.
- **FR-CAM-002** Support four simultaneous prototype camera feeds.
- **FR-CAM-003** Store camera/stream profiles data-driven, not hard-coded.
- **FR-CAM-004** Monitor camera status/last-frame time.
- **FR-CAM-005** Reconnect transiently disconnected cameras.
- **FR-CAM-006** Keep camera secrets off frontend.
- **FR-CAM-007** Associate camera with zone/location.
- **FR-CAM-008** Support main and lower-resolution sub-stream configuration.

- **FR-MEDIA-001** MediaMTX ingests camera RTSP streams locally.
- **FR-MEDIA-002** Distribute stream to local inference.
- **FR-MEDIA-003** Serve authorized WebRTC live view.
- **FR-MEDIA-004** Record continuous main stream locally in segments.
- **FR-MEDIA-005** Maintain recording index sufficient for event clip extraction.
- **FR-MEDIA-006** Extract 30-second incident clip after verification.

## AI

- **FR-AI-001** Run YOLOv11-based inference.
- **FR-AI-002** Preserve model version and confidence.
- **FR-AI-003** Use object tracking.
- **FR-AI-004** Use temporal/contextual analysis.
- **FR-AI-005** Generate durable accident candidate metadata.
- **FR-AI-006** Support low-confidence/needs-review.
- **FR-AI-007** Persist false-positive rejection.
- **FR-AI-008** Record performance telemetry needed for formal evaluation.

## Verification/ALPR

- **FR-INC-001** Persist accident lifecycle.
- **FR-INC-002** Authorize verification/rejection.
- **FR-INC-003** Audit incident-state transitions.
- **FR-INC-004** Link evidence and model provenance.

- **FR-ALPR-001** Plate-region detection.
- **FR-ALPR-002** OCR.
- **FR-ALPR-003** Raw + normalized result.
- **FR-ALPR-004** Confidence/readability state.
- **FR-ALPR-005** Link plate/vehicle evidence to incident.
- **FR-ALPR-006** Vehicle attributes only when supported.

## Alerting

- **FR-ALT-001** Generate alert only after verified incident.
- **FR-ALT-002** Persist alert.
- **FR-ALT-003** Realtime delivery to authorized dashboard/PWA.
- **FR-ALT-004** Delivery-attempt status.
- **FR-ALT-005** Retry transient failure.
- **FR-ALT-006** Idempotent/deduplicated alert.
- **FR-ALT-007** Responder acknowledgement.
- **FR-ALT-008** Timestamp measurement for alert latency.

## S3

- **FR-S3-001** Upload canonical 30-second verified incident clip.
- **FR-S3-002** Private bucket/object.
- **FR-S3-003** Server-side encryption.
- **FR-S3-004** Public access blocked.
- **FR-S3-005** Authorized, time-limited pre-signed retrieval.
- **FR-S3-006** Durable upload status/retry.
- **FR-S3-007** Lifecycle retention configuration.

## Kinesis Video Streams

- **FR-KVS-001** Provide an edge KVS producer/bridge.
- **FR-KVS-002** Support `KVS_EVENT` publishing of bounded event video.
- **FR-KVS-003** Support `KVS_ON_DEMAND` remote cloud video session if enabled.
- **FR-KVS-004** Keep `KVS_CONTINUOUS` disabled unless research-change approval exists.
- **FR-KVS-005** Persist KVS stream/session metadata without storing AWS long-term secrets.
- **FR-KVS-006** Authenticate producer with least-privilege AWS credentials/role.
- **FR-KVS-007** Encrypt KVS media at rest using AWS-managed or approved customer-managed KMS key.
- **FR-KVS-008** Stop/pause publishing cleanly when mode/session ends.
- **FR-KVS-009** Local AI/recording continues if KVS unavailable.
- **FR-KVS-010** Record KVS publish failures/latency/bytes for observability.
- **FR-KVS-011** Prevent an unauthorized app user from requesting cloud publication/viewing.
- **FR-KVS-012** Apply configured KVS retention appropriate to approved mode.

## Network

- **FR-NET-001** Maintain a camera VLAN/LAN isolated from unrestricted Internet.
- **FR-NET-002** Edge unit reaches camera VLAN through controlled interface/rules.
- **FR-NET-003** Camera devices cannot directly reach AWS/Internet by default.
- **FR-NET-004** Separate application/management/AWS egress traffic from camera traffic.
- **FR-NET-005** Document IP addressing/VLANs/routes.
- **FR-NET-006** Apply firewall/ACL rules based on least connectivity.
- **FR-NET-007** Provide DNS/NTP strategy.
- **FR-NET-008** Monitor link/packet/stream network health.
- **FR-NET-009** Measure bandwidth for four-camera local streams and KVS publication modes.
- **FR-NET-010** Support Internet outage without stopping local detection/recording.
- **FR-NET-011** Use Cloudflare Tunnel only for approved application routes.
- **FR-NET-012** Do not expose PostgreSQL, raw RTSP, or camera management to public Internet.

## Dashboard/PWA

- **FR-WEB-001** Authentication.
- **FR-WEB-002** Role-aware navigation.
- **FR-WEB-003** Live camera view.
- **FR-WEB-004** Camera/network health.
- **FR-WEB-005** Candidate/incident queue.
- **FR-WEB-006** Verification workflow.
- **FR-WEB-007** Evidence/incident clip.
- **FR-WEB-008** ALPR/vehicle view.
- **FR-WEB-009** Alert status.
- **FR-WEB-010** S3/KVS media status where operationally useful.
- **FR-WEB-011** User/role administration.
- **FR-WEB-012** System/network health for authorized technical users.

- **FR-PWA-001** Responsive/installable.
- **FR-PWA-002** Receive authorized alerts.
- **FR-PWA-003** Incident detail.
- **FR-PWA-004** Secure evidence access.
- **FR-PWA-005** Acknowledge.
- **FR-PWA-006** Response status.
- **FR-PWA-007** Offline/stale state.
- **FR-PWA-008** Re-sync after reconnect.

## Evaluation

- **FR-EVAL-001** Export/preserve objective technical metrics.
- **FR-EVAL-002** Keep questionnaire data separate from technical metrics.
- **FR-EVAL-003** Preserve model/runtime/network/AWS environment metadata.
- **FR-EVAL-004** Provide hardware/network evidence needed by qualified evaluators.
