# AWS Resource / IAM Matrix

Fill actual ARNs in a secret-safe environment-specific inventory.

| Component | Resource | Needs | Must not have |
|---|---|---|---|
| KVS producer | selected KVS stream | publish media, describe endpoint as required | unrelated S3 admin |
| KVS control backend | KVS stream/session metadata | selected control/read APIs | unrestricted IAM admin |
| S3 uploader | incident bucket prefix | put/head as required | public ACL, delete-all unless required |
| Clip viewer backend | incident bucket prefix | presign/get authorization path | list entire account unnecessarily |
| DevOps | resource provisioning | controlled infra permissions | permanent root credentials |

## Policy review rule
Security Engineer reviews:
- resource scope;
- conditions;
- principal;
- wildcard actions/resources;
- KMS permissions.
