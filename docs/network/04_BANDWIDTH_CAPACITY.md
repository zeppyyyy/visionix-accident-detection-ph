# Network Bandwidth and Capacity Planning

## Measure, do not guess

For each camera record:
- codec;
- main-stream resolution/FPS/bitrate;
- sub-stream resolution/FPS/bitrate;
- actual observed bitrate;
- RTSP transport mode.

## Local switch load

Approximate aggregate:
`sum(main stream bitrate + sub-stream bitrate + protocol overhead)`

Include:
- four cameras;
- local WebRTC viewing;
- recording;
- duplicate media fan-out if it traverses links multiple times.

## KVS bandwidth

Measure separately by mode:

### KVS_EVENT
- duration/event;
- published bitrate;
- events/day;
- total outbound GB.

### KVS_ON_DEMAND
- selected camera bitrate;
- average session duration;
- concurrent sessions;
- total outbound.

### KVS_CONTINUOUS
Do not design as assumed/research-default.
If approved, calculate 24/7 monthly data egress-to-AWS producer volume and cost implications.

## Internet bottleneck
Mobile hotspot demonstrations may introduce:
- variable latency;
- limited uplink;
- packet loss;
- carrier NAT.

KVS/S3/cloud results must record the Internet condition.
