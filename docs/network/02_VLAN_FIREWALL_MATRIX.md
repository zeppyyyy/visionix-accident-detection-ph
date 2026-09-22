# VLAN / Firewall Matrix

The Network Engineer must convert this conceptual matrix into the actual firewall syntax for the selected router/firewall.

| Source | Destination | Service | Default | Purpose |
|---|---|---|---|---|
| Camera VLAN | Internet | Any | DENY | prevent camera Internet access |
| Camera VLAN | Edge | established/reply only unless camera pushes | RESTRICT | camera stream path |
| Edge | Camera | RTSP TCP/UDP as required | ALLOW specific | MediaMTX ingest |
| Edge | Camera | HTTPS/HTTP management | ALLOW admin IP only | configuration/health |
| Edge | PostgreSQL | DB port local | ALLOW specific | app DB |
| User VLAN | PostgreSQL | DB | DENY | no direct DB |
| User VLAN | Camera | management/RTSP | DENY | app uses services, not cameras |
| App clients | FastAPI/Web | HTTPS | ALLOW | application |
| Edge | AWS KVS/S3 | TLS | ALLOW | cloud services |
| Edge | DNS | DNS | ALLOW specific | resolution |
| Edge/Cameras | NTP | NTP | ALLOW approved | clock sync |
| Internet | Camera VLAN | Any | DENY | no inbound camera exposure |
| Internet | Edge private services | Any | DENY | no port forwarding |
| Cloudflare tunnel | App origin | configured local HTTP(S) | ALLOW local | remote application |

## Verification
Do not mark network isolation complete until packet/routing tests verify these rules.
