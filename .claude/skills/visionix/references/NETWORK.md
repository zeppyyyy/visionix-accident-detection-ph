# Network Architecture

## Goal

Create a network that supports:
- reliable multi-camera RTSP;
- PoE;
- local edge AI;
- WebRTC;
- controlled AWS egress;
- Cloudflare Tunnel;
while preventing cameras from becoming Internet-exposed IoT endpoints.

## Recommended zones

### VLAN 10 — CAMERA
Example: `10.10.10.0/24`
- IP cameras only
- no direct Internet route
- management only from approved admin/edge addresses
- RTSP only to edge/media services as required

### VLAN 20 — EDGE/SERVER
Example: `10.10.20.0/24`
- edge host
- MediaMTX
- FastAPI
- PostgreSQL
- workers

### VLAN 30 — MANAGEMENT
Example: `10.10.30.0/24`
- administrator engineering devices
- switch/firewall management
- no general user devices

### VLAN 40 — APPLICATION/USER
Example: `10.10.40.0/24`
- local dashboard clients
- approved user endpoints

### WAN/Internet
- AWS HTTPS/KVS endpoints
- Cloudflare Tunnel
- software updates through controlled policy

These subnets are examples. The Network Engineer chooses the actual addressing plan.

## Camera rule
CAMERA VLAN:
- can send/receive only what is needed;
- cannot browse Internet;
- cannot connect directly to AWS;
- cannot reach PostgreSQL.

## Edge egress
Edge KVS/S3 workers may reach AWS endpoints over TLS.
Cloudflare tunnel client may create outbound tunnel connection.

## Routing/firewall
Prefer deny-by-default between VLANs, then allow:
- edge → camera RTSP/management as required;
- approved app clients → application endpoint;
- management → network devices;
- edge → DNS/NTP;
- edge → AWS/Cloudflare HTTPS/TLS.

## No public exposure
Do not port-forward:
- RTSP;
- camera web admin;
- PostgreSQL;
- SSH/RDP unless separately controlled;
- MediaMTX admin interfaces.
