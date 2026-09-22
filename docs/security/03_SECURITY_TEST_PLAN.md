# Security Test Plan

## Application
- unauthenticated endpoint;
- role escalation;
- IDOR incidents/clips;
- WebSocket authz;
- XSS;
- injection;
- CSRF if cookie-based state change requires it;
- rate-limit tests.

## Network
- camera → Internet denied;
- user → camera denied;
- Internet → RTSP denied;
- Internet → DB denied;
- management access scoped.

## AWS
- S3 public access check;
- KVS/S3 IAM policy review;
- unauthorized KVS producer denied;
- unauthorized KVS consumer/session denied;
- KMS policy review;
- expired/revoked credential behavior;
- pre-signed S3 expiry/object scoping.

## Secrets
- Git history/current tree scan;
- logs;
- frontend bundles;
- CI variables.

## Release
Critical/high unresolved findings block.
