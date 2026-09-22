# Performance / Reliability Test Plan

Measure:
- 1-camera baseline;
- 4-camera sustained;
- analyzed FPS/camera;
- detection latency;
- CPU/iGPU/RAM;
- disk throughput;
- network throughput;
- RTSP reconnect;
- WebRTC reconnect;
- API latency;
- alert latency;
- clip extraction;
- S3 upload;
- KVS producer throughput/latency;
- Internet restore behavior.

Record p50/p95/p99 where sample size/use case supports it.

Never call an unrun fifteen-camera simulation a tested deployment.
