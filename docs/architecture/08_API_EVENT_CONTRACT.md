# API and Event Contract

## REST resources
- `/auth`
- `/users`
- `/roles`
- `/zones`
- `/cameras`
- `/incidents`
- `/incidents/{id}/verify`
- `/incidents/{id}/reject`
- `/incidents/{id}/vehicles`
- `/incidents/{id}/clip`
- `/incidents/{id}/alerts`
- `/media/kvs/sessions`
- `/system/health`
- `/network/health`
- `/reports`

Exact routes may differ; maintain contract documentation.

## WebSocket events
- `camera.health.changed`
- `incident.candidate.created`
- `incident.verified`
- `incident.rejected`
- `clip.extraction.changed`
- `clip.s3.changed`
- `media.kvs.changed`
- `alert.delivery.changed`
- `responder.acknowledged`
- `system.degraded`

## Envelope
```json
{
  "event_id": "uuid",
  "event_type": "incident.verified",
  "schema_version": 1,
  "occurred_at": "UTC ISO8601",
  "correlation_id": "uuid",
  "resource_id": "uuid",
  "data": {}
}
```

WebSocket is a notification channel. PostgreSQL remains durable application truth.


## Remote responder realtime alert events

Add/maintain application WebSocket events such as:

- `incident.alert.created`
- `incident.alert.delivered`
- `incident.alert.acknowledged`
- `incident.response.started`
- `incident.resolved`

Example payload:

```json
{
  "event_id": "uuid",
  "event_type": "incident.alert.created",
  "schema_version": 1,
  "occurred_at": "UTC ISO8601",
  "correlation_id": "uuid",
  "resource_id": "incident-uuid",
  "data": {
    "alert_id": "uuid",
    "camera_id": "uuid",
    "location_label": "authorized-display-value",
    "incident_state": "verified",
    "evidence_available": true
  }
}
```

The WebSocket event is a realtime hint.
The client must resynchronize from durable REST/application state after reconnect.

Do not put KVS temporary credentials, RTSP URLs, camera passwords, or unrestricted S3 URLs in the alert payload.
