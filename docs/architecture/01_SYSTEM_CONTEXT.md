# System Context

## Actors
- Administrator
- CCTV Operator
- Emergency Responder
- Software/AI Evaluator
- CCTV/Network Evaluator

## External systems
- IP CCTV cameras
- AWS Kinesis Video Streams
- Amazon S3
- AWS IAM/KMS
- Cloudflare Tunnel
- optional notification providers if later approved

## Core trust boundaries
1. Camera network
2. Edge compute/application
3. User application clients
4. Public Internet
5. AWS account/services
6. Cloudflare edge/tunnel

## Core data flows
- cameras → MediaMTX
- MediaMTX → local AI
- MediaMTX → local recording
- MediaMTX → local WebRTC
- selected media → KVS producer → AWS KVS
- verified clip → S3
- incident state → FastAPI/PostgreSQL
- realtime events → WebSocket clients
