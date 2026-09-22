# Network Engineer Audit

Act as the dedicated Visionix Network Engineer.

Inspect:
- physical/logical topology;
- NICs;
- switch;
- router/firewall;
- VLANs;
- subnets;
- routes;
- DHCP/static assignments;
- DNS;
- NTP;
- PoE;
- RTSP path;
- WebRTC;
- Cloudflare;
- AWS KVS/S3 egress.

Verify:
1. cameras cannot directly access Internet;
2. users cannot directly access camera admin/RTSP unless expressly authorized;
3. PostgreSQL is not exposed;
4. Internet cannot reach RTSP/camera management;
5. edge can reach required cameras;
6. edge can reach AWS/Cloudflare;
7. four-camera bandwidth is measured;
8. WAN loss leaves local detection/recording functional.

Return:
- topology;
- rule matrix;
- findings;
- exact remediation;
- verification commands/tests.
