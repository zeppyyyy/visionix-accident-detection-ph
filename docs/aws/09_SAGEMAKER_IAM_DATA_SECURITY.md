# SageMaker IAM and Data Security

## Execution role
Use a dedicated SageMaker execution role with least privilege to:
- approved dataset S3 prefixes;
- approved model/output prefixes;
- required logging/monitoring resources;
- approved KMS keys if used.

Avoid account-wide S3 access.

## S3 controls
- Block Public Access;
- encryption;
- least-privilege bucket policy;
- lifecycle/versioning where appropriate.

## Privacy
Real CCTV training footage containing identifiable people or plates must not be uploaded unless it is authorized, covered by the study purpose/DPIA, access controlled, and given a defined retention policy.

## Credentials
Training code must not contain hard-coded AWS access keys. Use IAM roles/temporary credentials.

## Audit metadata
Record job name, execution role, dataset version, artifact location, model version, and approval status.
