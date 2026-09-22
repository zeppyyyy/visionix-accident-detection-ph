# Technology Baseline

## Frontend
- React
- TypeScript
- Tailwind CSS
- PWA

## Backend
- Python
- FastAPI
- REST
- WebSocket
- background workers

## AI/CV
- Ultralytics YOLOv11
- PyTorch
- OpenCV
- NumPy
- FFmpeg
- ByteTrack or approved equivalent
- OpenVINO or ONNX
- quantization for edge

## Media
- IP CCTV / RTSP
- MediaMTX
- local segmented recording
- WebRTC for low-latency live view
- main/sub-stream profiles

## Data
- PostgreSQL

## AWS
- Amazon S3
- Amazon Kinesis Video Streams
- AWS IAM
- AWS KMS / KVS server-side encryption
- AWS SDK/Producer SDK or approved GStreamer KVS integration
- optional CloudWatch observability where adopted

## Remote access
- Cloudflare Tunnel

## Network
- CAT6
- PoE
- managed PoE switch preferred
- VLAN-capable switching/router/firewall preferred
- isolated camera network
- separate Internet/AWS egress path
- DNS/NTP
- UPS recommended

## Prototype
- 4 IP cameras
- mid-range edge computer/laptop
- local surveillance storage
- ~5–10 analysis FPS/camera target subject to actual benchmark

## Production direction
For up to 15 cameras:
- dedicated cooled edge host;
- hardware AI accelerator;
- >=16 GB RAM;
- SSD OS/buffer;
- surveillance-grade recording storage;
- managed network segmentation.


## Remote live-view technology

- Amazon Kinesis Video Streams with WebRTC
- KVS signaling channels
- WebRTC ICE
- AWS-provided STUN/TURN path
- JavaScript WebRTC viewer integration for browser/PWA
- C/embedded/GStreamer-capable WebRTC producer path on the edge, selected according to implementation constraints
- short-lived viewer AWS authorization via approved backend/Cognito/STS design

Cloudflare Tunnel remains the application/control-plane remote path. KVS WebRTC is the remote media plane.
## Approved managed training path
Use Amazon SageMaker for YOLOv11 training/fine-tuning/evaluation, private S3 for approved training/model artifacts, and ONNX/OpenVINO export for local edge inference. Do not default to Colab/RunPod when SageMaker is the approved project environment unless explicitly requested for experimentation.

