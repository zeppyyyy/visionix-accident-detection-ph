# Release Checklist

- [ ] Objectives/requirements current
- [ ] KVS mode documented
- [ ] RC-001 aligned
- [ ] 4-camera path tested
- [ ] Network isolation tested
- [ ] Network config backed up
- [ ] AI metrics measured
- [ ] 30-sec clip validated
- [ ] S3 private/encrypted
- [ ] KVS IAM/KMS reviewed
- [ ] KVS failure local-safe
- [ ] Cloudflare routes reviewed
- [ ] RBAC/object authz tested
- [ ] PWA/dashboard critical E2E
- [ ] DPIA/retention current
- [ ] No critical/high security issue
- [ ] Documentation current


## Sprint process
- [ ] Think complete
- [ ] Plan complete
- [ ] Design approved
- [ ] Build complete
- [ ] Independent Review passed
- [ ] Test passed
- [ ] Ship/smoke passed
- [ ] Production-grade gate passed

## Remote mobile CCTV
- [ ] Off-site phone/browser tested
- [ ] No public RTSP
- [ ] KVS WebRTC signaling works
- [ ] STUN/TURN path tested/validated
- [ ] Temporary viewer authorization
- [ ] Session TTL/revoke
- [ ] Unauthorized viewer denied
- [ ] AWS outage leaves local pipeline operational


## Local detection → remote responder alert
- [ ] Local alert persists before remote fan-out
- [ ] Off-site responder receives realtime alert
- [ ] KVS video remains active during alert
- [ ] Stable logical alert ID prevents duplicate UI alerts
- [ ] WebSocket reconnect resynchronizes missed alerts
- [ ] Responder acknowledgement persists
- [ ] Unauthorized responder denied
- [ ] Internet outage queues/resumes safely
- [ ] Alert latency measured independently of video latency
