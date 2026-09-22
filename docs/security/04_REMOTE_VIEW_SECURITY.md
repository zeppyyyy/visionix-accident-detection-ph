# Remote CCTV Security

## Principle

Remote viewing increases the confidentiality risk of CCTV footage. Access must be explicit, least-privilege, short-lived, and auditable.

## Required controls

### Application
- normal Visionix authentication;
- backend object-level authorization for camera;
- remote-view permission separate where useful;
- session TTL;
- session revoke;
- rate/concurrency limits.

### AWS
- no long-lived browser keys;
- temporary scoped credentials;
- signaling-channel resource restrictions where supported;
- KMS/SSE controls;
- least-privilege IAM.

### Network
- no direct RTSP public route;
- no camera management exposure;
- no PostgreSQL exposure.

### UI
- do not reveal internal IPs/RTSP URL;
- do not reveal AWS secrets;
- clear permission/expired state.

## Audit events
- remote_view.requested
- remote_view.authorized
- remote_view.denied
- remote_view.started
- remote_view.stopped
- remote_view.expired
- remote_view.failed

Store:
- user;
- camera;
- timestamps;
- outcome;
- correlation ID.

Do not log temporary AWS secret/session tokens.

## Threat cases
- user guesses another camera ID;
- stolen viewer config;
- credential copied;
- expired credential reuse;
- unlimited session creation;
- compromised phone;
- screenshot/screen recording by authorized user;
- AWS role too broad.

The last item cannot be solved entirely in software; document residual risk and organizational policy.
