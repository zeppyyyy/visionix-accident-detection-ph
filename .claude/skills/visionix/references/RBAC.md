# Role-Based Access Control

Backend policy is authoritative.

| Capability | Admin | CCTV Operator | Emergency Responder | Software/AI Evaluator | CCTV/Network Evaluator |
|---|---:|---:|---:|---:|---:|
| User/role admin | A | — | — | — | — |
| Camera metadata | A | R | — | R test | R supervised |
| Camera credentials | restricted A | — | — | — | supervised only if required |
| Live local view | R | R | limited | supervised | supervised |
| Request KVS on-demand session | policy | policy | policy/assigned | normally — | normally — |
| Accident candidates | R | R/W | — | test R | — |
| Verify/reject | W | W | — | — | — |
| Confirmed incidents | R | R | assigned | sanitized | sanitized |
| Plate data | policy | policy | minimum | masked/sanitized | — |
| S3 incident clip | authorized | authorized | assigned | supervised | supervised |
| Alerts | R | R | R/W ack | — | — |
| Network health | R | limited | — | limited | R |
| System logs | R | limited | own | supervised technical | network subset |
| AWS config | restricted | — | — | — | — |
| Evaluation metrics | R | relevant | relevant | R | relevant |

## Special KVS rule

A user-facing request to initiate or view KVS media must be authorized by backend policy.

Never give browser clients long-lived AWS credentials.

Use backend-issued short-lived access or application-mediated access according to the selected KVS consumer design.
