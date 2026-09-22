# Deployment Topology

## Edge host
Runs, as separate processes/containers where practical:
- MediaMTX
- FastAPI
- PostgreSQL (prototype) or approved local DB host
- vision worker
- ALPR worker
- recording/clip worker
- alert worker
- KVS producer bridge
- S3 upload worker
- frontend/static app or approved web server
- Cloudflare Tunnel client

## Network interfaces
Preferred:
- NIC/VLAN for camera network;
- separate Internet/application uplink.

Avoid bridging camera VLAN directly to Internet.

## AWS
- Kinesis Video Stream resource(s)
- S3 bucket
- KMS keys as approved
- IAM roles/policies
- optional CloudWatch logs/metrics if configured

## Development
Can use:
- recorded video replayed as RTSP;
- local/mock AWS for some tests where appropriate;
but formal cloud integration must be tested against real configured AWS resources before being marked verified.
