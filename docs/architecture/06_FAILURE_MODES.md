# Failure Modes

| Failure | Local detection | Local recording | Alerts | S3 | KVS | UI requirement |
|---|---|---|---|---|---|---|
| Internet down | continue | continue | remote delivery may queue/fail | queue | unavailable/stop | show Internet degraded |
| One camera down | other cameras continue | affected camera stops | existing incidents continue | unaffected | affected stream only | camera offline |
| MediaMTX down | interrupted | interrupted | existing app works | existing jobs work | source unavailable | critical media degradation |
| Vision worker down | no new AI detection | continue | existing alerts work | existing jobs work | media can still be available | AI offline |
| PostgreSQL down | unsafe to create durable incidents | recording can continue | block/queue carefully | avoid untracked side effects | session control degraded | database critical |
| S3 down | continue | continue | continue | retry | unaffected | clip upload retry |
| KVS down | continue | continue | continue | continue | unavailable | KVS unavailable |
| Cloudflare down | continue | continue | local only | AWS egress may still work | may still work | remote app unavailable |
| Disk near full | detection may continue briefly | retention risk | alert | cloud unchanged | cloud unchanged | urgent storage warning |

Every failure must have:
- detection;
- logging;
- user-visible status if operationally relevant;
- recovery strategy;
- test case.
