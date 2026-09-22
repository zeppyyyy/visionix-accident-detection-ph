# Remote Mobile Live-View Test Plan

## Functional

### RV-001 Off-site Wi-Fi
Phone/browser on another Internet connection:
- authenticate;
- request permitted camera;
- video becomes live;
- close session.

### RV-002 Cellular
Where available:
- repeat on mobile data.

### RV-003 Unauthorized
User without camera permission:
- backend denies before useful AWS media access.

### RV-004 Expired session
- TTL expires;
- media stops/authorization expires;
- UI clearly reports expiration.

### RV-005 Camera offline
- request fails gracefully;
- camera offline shown.

### RV-006 Edge producer restart
- viewer shows reconnecting/unavailable;
- local system recovers;
- new session/reconnect according to design.

### RV-007 AWS/KVS unavailable
- local detection/recording remains working;
- remote live view shows unavailable.

### RV-008 NAT/TURN
Test from a network where direct peer connectivity is unavailable if practical.
Verify TURN/relay path.

### RV-009 Multiple viewers
Test configured concurrent-viewer policy and service limits.

## Performance measurements

Record:
- authorization time;
- producer startup;
- signaling setup;
- time to first live frame;
- approximate glass-to-glass latency if measurable;
- bitrate;
- reconnect time;
- CPU/RAM impact on edge.

## Mobile usability

Test:
- portrait;
- landscape;
- fullscreen;
- screen rotation;
- background/foreground;
- network handoff Wi-Fi ↔ cellular if practical;
- low bandwidth/degradation.
