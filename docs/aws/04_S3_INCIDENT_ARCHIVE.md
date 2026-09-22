# Amazon S3 Incident Archive

## Canonical artifact
Each verified incident produces one canonical 30-second local clip for S3.

## Security
- private bucket;
- Block Public Access;
- server-side encryption;
- HTTPS;
- least privilege;
- lifecycle retention;
- no permanent public URL.

## Object key
Use non-sensitive structured keys, e.g.:
`incidents/YYYY/MM/DD/<incident_uuid>/<clip_uuid>.mp4`

Do not put a license plate in the object key.

## Metadata
May include:
- incident ID;
- camera ID;
- clip start/end;
- checksum;
- model version;
while avoiding unnecessary PII.

## Retrieval
Backend:
1. authenticate;
2. authorize incident/evidence;
3. generate short-lived pre-signed GET;
4. return it;
5. audit if required.

Do not persist pre-signed URLs.
