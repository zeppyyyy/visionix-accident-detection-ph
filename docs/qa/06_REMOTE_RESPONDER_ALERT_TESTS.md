# Local Detection → Remote Responder Alert Test Plan

## RRA-001 Same viewed camera
Precondition:
- responder is off-site;
- responder is watching Camera A through KVS WebRTC.

Action:
- local AI pipeline creates an alertable incident on Camera A.

Expected:
- KVS video continues;
- remote in-app alert appears;
- incident ID/camera/time are correct;
- no page reload;
- responder can acknowledge.

## RRA-002 Other camera
Responder watches Camera A.
Incident occurs on Camera B.

Expected:
- responder receives Camera B alert;
- can jump to Camera B/incident if authorized;
- Camera A stream does not need to stop until the responder chooses.

## RRA-003 KVS reconnect
During active video, KVS media reconnects.

Expected:
- no duplicate logical accident notification;
- incident state remains correct.

## RRA-004 WebSocket reconnect
Application realtime connection is interrupted.

Expected:
- KVS may continue independently if media connectivity remains;
- after WebSocket reconnect the app fetches active/recent incidents;
- missed unacknowledged alert appears once.

## RRA-005 Internet outage at edge
Local accident detected while Internet is down.

Expected:
- local incident persists;
- local alert is queued/pending;
- local AI/recording continue;
- after Internet returns, authorized remote responder receives current incident state without duplicate logical incident.

## RRA-006 Unauthorized responder
Responder lacks permission for Camera B/incident.

Expected:
- no sensitive alert detail is delivered;
- direct REST/WebSocket access is denied.

## RRA-007 Acknowledgement
Responder acknowledges.

Expected:
- durable acknowledgement saved;
- other authorized clients receive updated acknowledgement state;
- repeated acknowledgement request is idempotent.

## RRA-008 Duplicate delivery attempt
Force retry/reconnect.

Expected:
- UI shows one logical alert;
- delivery-attempt records may be multiple;
- incident/alert identity remains stable.

## Metrics

Measure:
- local authoritative event timestamp;
- backend durable-alert timestamp;
- WebSocket send timestamp;
- remote receipt timestamp;
- acknowledgement timestamp.

Report alert-transmission latency separately from KVS video latency.
