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
