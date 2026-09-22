# Network Monitoring and Test Plan

## Monitor
- interface up/down;
- camera reachability;
- RTSP continuity;
- packet loss if measurable;
- latency/jitter where useful;
- switch port/PoE state;
- bandwidth;
- DNS;
- NTP offset;
- Internet reachability;
- AWS reachability;
- Cloudflare tunnel health.

## Security tests
- camera cannot reach Internet;
- user VLAN cannot reach camera admin;
- user VLAN cannot reach PostgreSQL;
- Internet cannot directly reach RTSP/DB/camera UI;
- only edge KVS process has KVS permissions/egress as designed.

## Failure drills
1. unplug camera;
2. disable switch port;
3. disconnect WAN;
4. restore WAN;
5. block AWS endpoint;
6. stop Cloudflare tunnel;
7. introduce high-latency/loss test if tooling permits;
8. reboot PoE switch;
9. verify clocks remain usable/recover.

## Evidence
Record:
- date;
- topology;
- firmware;
- firewall version;
- command/output or screenshot;
- expected;
- observed;
- pass/fail.
