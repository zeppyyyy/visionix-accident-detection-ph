# Remote-View Network Path

## Edge outbound requirements

The edge environment must be able to reach the Kinesis Video Streams with WebRTC service endpoints required by the selected AWS Region.

Network policy must allow the approved outbound:
- HTTPS control-plane calls;
- secure WebSocket signaling;
- STUN/TURN connectivity required by the WebRTC path.

The Network Engineer validates the exact endpoint/protocol requirements against the deployed AWS SDK/service configuration.

## Inbound

Do not create public inbound port-forwarding for:
- camera RTSP;
- camera web admin;
- PostgreSQL;
- MediaMTX internals.

KVS WebRTC and Cloudflare rely on outbound-established connectivity patterns, reducing the need for public ingress to the CCTV site.

## Mobile networks

Test remote viewer from:
- another Wi-Fi network;
- mobile/cellular data where available;
- restrictive NAT scenario where practical.

Do not test only from the same LAN and call the feature remote-ready.

## Firewall validation

Confirm:
- KVS signaling connection succeeds;
- STUN path succeeds where possible;
- TURN fallback is possible under tested restrictive network;
- local camera isolation remains unchanged.

## Observability

Record:
- session setup time;
- ICE connection state;
- selected candidate type if exposed safely;
- disconnect/reconnect count;
- video-start time;
- bytes/bitrate if available.

Avoid logging temporary credentials or sensitive ICE details unnecessarily.
