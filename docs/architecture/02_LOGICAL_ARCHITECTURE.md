# Logical Architecture

```text
+--------------------- Camera VLAN / LAN ----------------------+
| Camera 1 ----\                                             |
| Camera 2 -----+--> PoE Switch ---> Edge NIC (camera side)  |
| Camera 3 -----+                                             |
| Camera 4 ----/                                              |
+-------------------------------------------------------------+
                              |
                              v
                       +--------------+
                       |   MediaMTX   |
                       +--------------+
                         |    |     |
             sub-stream  |    |     | WebRTC
                         |    |     +----------------------+
                         |    |                            |
                         v    v                            v
                  +----------+----+                +--------------+
                  | Vision Worker |                | Web Dashboard |
                  | YOLOv11       |                +--------------+
                  | Tracker       |
                  | Context       |
                  +-------+-------+
                          |
                          v
                 +------------------+
                 | Incident Domain  |
                 +----+--------+----+
                      |        |
                      |        +--------------------+
                      v                             v
                PostgreSQL                    Alert Worker
                      |                             |
                      |                         WebSocket
                      |                             |
                      +------------------------- Dashboard/PWA
                      |
            +---------+----------------+
            |                          |
            v                          v
     Clip Extraction             KVS Publisher
       (30 sec)               event/on-demand only
            |                          |
            v                          v
       Local clip             AWS Kinesis Video Streams
            |
            v
       Private S3

Edge Internet NIC / egress
     |
     +--> HTTPS AWS endpoints
     +--> Cloudflare Tunnel
```

## Local-first rule
AI and continuous recording do not depend on KVS/S3/Cloudflare availability.

## Control plane vs media plane

### Control plane
- FastAPI REST
- WebSocket
- auth/RBAC
- incidents
- alerts
- AWS publication requests
- network/system health

### Local media plane
- RTSP
- MediaMTX
- recording
- AI input
- local WebRTC

### Cloud media plane
- KVS producer
- KVS stream
- S3 incident clip

Keep these concerns separate.
