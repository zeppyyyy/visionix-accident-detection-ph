# Database Blueprint

## Tables/domains

### Identity
users, roles, permissions, user_roles, sessions

### Network/monitoring
zones, cameras, camera_stream_profiles, camera_health_events, network_health_events

### AI
model_versions, detection_runs, accident_candidates, track_summaries

### Incidents
accident_events, incident_state_transitions, incident_vehicles, plate_predictions, evidence_assets

### Media
incident_clips, media_jobs

### AWS
s3_upload_attempts, kvs_stream_bindings, kvs_sessions, kvs_publish_attempts

### Response
alerts, notification_deliveries, responder_actions

### Governance
audit_logs, evaluation_runs, technical_metrics

## KVS session fields
- id
- mode
- camera_id
- incident_id nullable
- stream_arn/reference
- requested_by
- authorized_at
- started_at
- expires_at
- stopped_at
- status
- bytes_published if measured
- error_code
- created_at

No AWS secrets.

## S3 clip
Do not store pre-signed URL.
Store stable bucket/object metadata only.
