# Remote Mobile CCTV UX

## Main objective

A responder/authorized user should be able to open an assigned camera from a phone away from the site without understanding RTSP, KVS, STUN, TURN, or AWS.

## User flow

1. Sign in.
2. Open Cameras or Incident.
3. Tap `Live Camera`.
4. Backend authorizes.
5. UI shows `Connecting securely…`.
6. Video starts.
7. Status shows `Live` plus data-freshness/connection state.
8. User can:
   - rotate phone;
   - enter fullscreen;
   - return to incident;
   - retry if connection drops.
9. When session expires:
   - video stops;
   - UI says session expired;
   - user can request a new session if still authorized.

## Mobile states

### Connecting
Show:
- camera/location;
- spinner/progress;
- cancel.

### Live
Show:
- LIVE label;
- camera name/location;
- timestamp/freshness;
- network quality indicator if available;
- fullscreen;
- close.

### Reconnecting
Keep last frame visually distinguishable as stale.
Do not show stale video as live.

### Unavailable
Examples:
- camera offline;
- edge producer unavailable;
- Internet/AWS unavailable;
- session limit reached.

### Permission denied
Do not expose AWS or internal network details.

## Video quality

Prefer a remote-view profile appropriate to mobile:
- bounded resolution;
- bounded bitrate;
- adaptive strategy if implemented.

The recording-quality main stream should not automatically be the remote mobile stream.

## Accessibility

- accessible play/retry/fullscreen controls;
- visible focus;
- text state labels;
- no color-only state;
- orientation support;
- reasonable touch targets.
