# IP Addressing and Device Inventory Template

## Networks

| VLAN | Name | CIDR | Gateway | DHCP? | Notes |
|---:|---|---|---|---|---|
| 10 | CAMERA | TBD | TBD | static/reservation preferred | no Internet |
| 20 | EDGE | TBD | TBD | controlled | server services |
| 30 | MGMT | TBD | TBD | controlled | administration |
| 40 | USER | TBD | TBD | yes | local app clients |

## Devices

| Device | Role | VLAN | IP | MAC | Switch port | PoE | Notes |
|---|---|---:|---|---|---|---|---|
| CAM-01 | IP camera | 10 | | | | yes | |
| CAM-02 | IP camera | 10 | | | | yes | |
| CAM-03 | IP camera | 10 | | | | yes | |
| CAM-04 | IP camera | 10 | | | | yes | |
| EDGE-01 | edge server | 20/10 | | | | no | dual NIC/VLAN |
| SW-01 | PoE switch | mgmt | | | | | |
| FW-01 | router/firewall | — | | | | | |

Do not put passwords, AWS keys, or secret RTSP URLs in this file.
