# KVS Security, IAM, and KMS

## IAM principle
Use one dedicated identity/role for producer functionality and separate consumer/control permissions where possible.

## Producer
Grant only required KVS actions/resources.

Avoid wildcard account-wide permissions if resource-scoped permissions are supported for the selected operations.

## Consumer/viewer
Do not distribute permanent AWS credentials to browser/PWA users.

Use:
- backend-mediated access;
- short-lived AWS credentials/session where the selected viewer architecture requires it;
- strict authorization before granting access.

## Encryption
Kinesis Video Streams media is protected at rest by server-side encryption using AWS KMS.

Choose/document:
- AWS-managed KVS key; or
- approved customer-managed KMS key.

If customer-managed:
- define key policy;
- producer data-key permissions;
- consumer decrypt permissions;
- rotation/governance.

## Transport
Use TLS-supported AWS endpoints.

## Audit
Where practical capture:
- stream/session creation;
- access;
- producer failures;
- IAM changes;
- key changes;
without logging sensitive tokens.

## Secret handling
Prefer:
- role/temporary credentials;
- environment/secret injection;
- no source-controlled static key.

Rotate any credential exposed during development.
