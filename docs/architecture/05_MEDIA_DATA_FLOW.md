# Media Data Flow

## Normal local flow
1. camera encodes main/sub RTSP profiles;
2. CAT6/PoE transport to switch;
3. edge MediaMTX consumes RTSP;
4. sub-stream feeds AI;
5. main stream feeds recording;
6. approved user gets WebRTC live view;
7. AI candidate references timestamps, not raw copied video by default.

## Verified incident
1. incident becomes verified;
2. recording worker calculates 30-second window;
3. local segments are remuxed/extracted;
4. checksum/duration validated;
5. canonical clip uploads to S3;
6. optional KVS event publication starts according to mode;
7. alert references incident/evidence metadata.

## On-demand KVS
1. authorized user requests cloud live view;
2. backend validates permission/camera/session;
3. KVS publishing job starts for selected camera;
4. authorized KVS viewing path established according to application design;
5. TTL/session expiry stops producer;
6. audit session.

## Data minimization
Do not create duplicate cloud video copies unless there is a defined purpose.
