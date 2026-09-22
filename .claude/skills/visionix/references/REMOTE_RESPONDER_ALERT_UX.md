# Remote Responder Alert UX

## Principle

The responder may already be watching a live KVS stream on a phone.

The accident notification must be noticeable without forcing the video player to stop or navigate away.

Follow the existing Visionix UI patterns.

## When the viewed camera detects an accident

Show an in-context incident alert using the existing banner/card/toast/dialog pattern that best matches the current application.

Include:
- camera/location;
- detection/incident time;
- incident state;
- concise severity/priority if the current domain uses it;
- `Open Incident`;
- `Acknowledge`.

Do not cover the entire video unless the existing product already uses full-screen emergency dialogs.

## When another camera detects an accident

Show:
- camera/location;
- incident time;
- `View Camera`;
- `Open Incident`;
- `Acknowledge` when role permits.

## States

### New
Visually distinct and unacknowledged.

### Acknowledged
Show responder identity/time where authorized.

### Responding
Show operational status.

### Resolved
De-emphasized; no longer presented as active emergency.

## Video continuity

Receiving the alert must not:
- stop KVS;
- reload the page;
- destroy fullscreen state unless the user chooses to open the incident;
- create a second viewer session unnecessarily.

## Reconnect

After WebSocket reconnect:
1. fetch durable active/recent incidents;
2. merge by incident/alert ID;
3. show missed unacknowledged alerts;
4. do not replay already-acknowledged alerts as new.

## Accessibility

- do not rely on color alone;
- use text/icon/state;
- ensure alert controls are keyboard/touch accessible;
- avoid repeated animation;
- use sound only if explicitly enabled by product policy/user setting.

## Existing UI rule

Do not create a new visual language for alerts.

Reuse the project's:
- status badge;
- notification;
- card;
- modal/drawer;
- button hierarchy;
- typography;
- spacing.
