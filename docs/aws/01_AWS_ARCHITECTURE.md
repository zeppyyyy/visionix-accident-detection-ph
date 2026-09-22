# AWS Architecture

## Services
- Amazon Kinesis Video Streams
- Amazon S3
- AWS IAM
- AWS KMS
- optional CloudWatch if adopted

## Data-path separation

### KVS
Purpose:
- controlled event/on-demand cloud video path.

### S3
Purpose:
- canonical 30-second verified incident clip archive.

These are not interchangeable.

## AWS data flow
```text
Edge MediaMTX/recording
       |
       +--> KVS Producer Bridge --> Kinesis Video Stream
       |
       +--> Clip Worker --> S3 private bucket

FastAPI/control service
       |
       +--> authorize KVS session/request
       +--> authorize S3 pre-signed clip retrieval
```

## AWS region
Choose one approved AWS Region and keep resources aligned where practical.

Record:
- region;
- stream names/ARNs;
- bucket;
- KMS key;
- IAM roles;
without committing secret credentials.
