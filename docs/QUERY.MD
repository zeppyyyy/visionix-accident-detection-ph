# Visionix — Database Schema & Query Reference

**Current dev DB:** SQLite (`backend/resq.db`)  
**Production target:** PostgreSQL 15+  
Queries are written in standard SQL. PostgreSQL-only syntax is noted where it differs from SQLite.

---

## Schema Overview

```
zones
  └── cameras  ──┬── alerts
                 ├── incidents
                 ├── detection_events
                 └── accident_events

responders          (standalone)
```

---

## File Storage Layout

```
backend/
├── clips/               ← accident video clips (MP4, faststart)
│   └── video_clip_YYYY-MM-DD_HHMMSS.mp4
├── snapshots/           ← accident still frames (JPEG)
│   └── {camera_id}_{unix_ts}.jpg
└── resq.db              ← SQLite database (dev)
```

`clip_path` and `snapshot_path` in `accident_events` store **filenames only** (not full paths).  
Full path = `backend/clips/{clip_path}` or `backend/snapshots/{snapshot_path}`.

---

## Table Definitions

### `zones`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `INTEGER` PK AUTOINCREMENT | |
| `name` | `VARCHAR(100)` UNIQUE NOT NULL | e.g. "Purok 1", "Zone A" |

### `cameras`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `VARCHAR(16)` PK | auto-generated: `CAM-XXXXXX` |
| `display_name` | `VARCHAR(100)` NOT NULL | |
| `stream_url` | `VARCHAR(500)` NOT NULL | RTSP / HTTP MJPEG |
| `protocol` | `VARCHAR(10)` NOT NULL | `rtsp` \| `http` |
| `zone_id` | `INTEGER` FK → `zones.id` | nullable |
| `status` | `VARCHAR(20)` NOT NULL DEFAULT `'online'` | `online` \| `offline` |
| `lat` | `FLOAT` | nullable |
| `lng` | `FLOAT` | nullable |
| `created_at` | `TIMESTAMP` NOT NULL DEFAULT `now()` | |

### `responders`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `VARCHAR(16)` PK | auto-generated: `RSP-XXXXXX` |
| `name` | `VARCHAR(100)` NOT NULL | |
| `role` | `VARCHAR(50)` NOT NULL | e.g. "Paramedic", "Police" |
| `status` | `VARCHAR(20)` NOT NULL DEFAULT `'available'` | `available` \| `busy` \| `offline` |

### `alerts`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `VARCHAR(16)` PK | auto-generated: `ALT-XXXXXX` |
| `severity` | `VARCHAR(20)` NOT NULL | `info` \| `warning` \| `critical` |
| `camera_id` | `VARCHAR(16)` FK → `cameras.id` | nullable |
| `message` | `VARCHAR(300)` NOT NULL | |
| `status` | `VARCHAR(20)` NOT NULL DEFAULT `'active'` | `active` \| `resolved` |
| `created_at` | `TIMESTAMP` NOT NULL DEFAULT `now()` | |

### `incidents`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `VARCHAR(16)` PK | auto-generated: `INC-XXXXXX` |
| `title` | `VARCHAR(200)` NOT NULL | |
| `description` | `VARCHAR(500)` | nullable |
| `severity` | `VARCHAR(20)` NOT NULL | |
| `camera_id` | `VARCHAR(16)` FK → `cameras.id` | nullable |
| `occurred_at` | `TIMESTAMP` NOT NULL DEFAULT `now()` | |
| `response_min` | `FLOAT` | nullable — response time in minutes |
| `status` | `VARCHAR(20)` NOT NULL DEFAULT `'open'` | `open` \| `resolved` |
| `plates` | `VARCHAR(500)` | nullable — JSON list of plate strings |
| `clip` | `VARCHAR(200)` | nullable — relative clip filename |
| `lat` | `FLOAT` | nullable |
| `lng` | `FLOAT` | nullable |

### `detection_events`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `INTEGER` PK AUTOINCREMENT | |
| `camera_id` | `VARCHAR(16)` FK → `cameras.id` | nullable |
| `detected_at` | `TIMESTAMP` NOT NULL DEFAULT `now()` | |
| `object_class` | `VARCHAR(50)` NOT NULL | `person` \| `bicycle` \| `car` \| `motorcycle` \| `bus` \| `truck` |
| `confidence` | `FLOAT` NOT NULL | YOLO detection confidence |
| `bbox` | `VARCHAR(100)` | JSON `[x1, y1, x2, y2]` |
| `plate` | `VARCHAR(50)` | nullable — OCR plate result |
| `frame_w` | `INTEGER` | nullable |
| `frame_h` | `INTEGER` | nullable |

### `accident_events`
| Column | Type | Notes |
|--------|------|-------|
| `id` | `INTEGER` PK AUTOINCREMENT | |
| `camera_id` | `VARCHAR(16)` FK → `cameras.id` | nullable |
| `detected_at` | `TIMESTAMP` NOT NULL DEFAULT `now()` | |
| `status` | `VARCHAR(20)` NOT NULL DEFAULT `'pending'` | see Status Values |
| `zone_name` | `VARCHAR(100)` | nullable — zone name snapshot at detection time |
| `vehicles` | `TEXT` | JSON list of vehicle dicts (see Vehicle Dict below) |
| `vehicle_types` | `TEXT` | JSON list of unique class names e.g. `["car","person"]` |
| `collision_bbox` | `VARCHAR(100)` | JSON `[x1, y1, x2, y2]` |
| `snapshot_path` | `VARCHAR(300)` | nullable — JPEG filename under `backend/snapshots/` |
| `clip_path` | `VARCHAR(300)` | nullable — MP4 filename under `backend/clips/` (written ~6 s after detection) |
| `confidence` | `FLOAT` NOT NULL DEFAULT `0.0` | heuristic + CNN blended score |
| `confirmed_threshold` | `FLOAT` NOT NULL DEFAULT `0.5` | CNN threshold at time of classification |
| `involves_person` | `BOOLEAN` NOT NULL DEFAULT `0` | `1` when a pedestrian is involved |
| `frame_w` | `INTEGER` | nullable |
| `frame_h` | `INTEGER` | nullable |

**Status values**

| Value | Set by | Meaning |
|-------|--------|---------|
| `pending` | AI pipeline | Heuristic collision detected, CNN uncertain — needs review |
| `confirmed` | AI pipeline | CNN + heuristic confident — triggers live alert |
| `rejected` | Reviewer | False positive — model learns label 0 from this |
| `escalated` | Reviewer | Needs supervisor / higher authority |
| `cleared` | Reviewer | Accident confirmed, scene now clear |
| `dispatched` | Reviewer | Responder dispatched to scene |

**Vehicle dict format** (one entry per vehicle in collision):
```json
{ "class": "car", "plate": "ABC 1234", "color": "red", "bbox": [x1,y1,x2,y2], "track_id": 3 }
```
Classes: `person` | `bicycle` | `car` | `motorcycle` | `bus` | `truck`  
> Tricycles, sidecars, and e-bikes are detected as `motorcycle` (no separate COCO class).  
> Two `person` tracks never trigger a collision — pedestrian-vs-pedestrian is excluded.

**Clip filename format**
```
video_clip_YYYY-MM-DD_HHMMSS.mp4
```
Example: `video_clip_2026-05-22_143022.mp4`  
Stored in `backend/clips/`. The DB stores only the filename; the API serves the file with HTTP range support for browser seeking.

---

## Indexes

| Index | Table | Columns | Purpose |
|-------|-------|---------|---------|
| `idx_ae_involves_person` | `accident_events` | `involves_person` | Filter pedestrian accidents |
| `idx_ae_status_person` | `accident_events` | `(status, involves_person)` | Dashboard confirmed-person queries |
| `idx_ae_camera_status` | `accident_events` | `(camera_id, status)` | Per-camera alert queries |

---

## Migration Notes

**pgvector** is not used and has no presence in this project.

### Current dev DB — SQLite (`backend/resq.db`)

The database is auto-created from SQLAlchemy models on every startup via `Base.metadata.create_all()`.  
`_migrate()` in `main.py` also adds any new columns idempotently so existing databases upgrade safely.

To start completely fresh (wipe all records, keep files on disk):
```bash
# Stop the backend first, then:
del backend\resq.db        # Windows
# rm backend/resq.db       # Unix
# Restart — create_all() rebuilds the full schema automatically
```

All clips (`backend/clips/`) and snapshots (`backend/snapshots/`) on disk are preserved when the DB is deleted.
The AI training datasets (`backend/ai/data/`) are also unaffected.

### Production — PostgreSQL (pgAdmin Query Tool)

```sql
-- Run once when deploying to PostgreSQL
-- Tables are created by SQLAlchemy create_all() on first startup.
-- These statements only needed when migrating an existing PostgreSQL DB.

ALTER TABLE accident_events
  ADD COLUMN IF NOT EXISTS vehicle_types       TEXT,
  ADD COLUMN IF NOT EXISTS involves_person     BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS confirmed_threshold FLOAT   NOT NULL DEFAULT 0.5;

-- Back-fill vehicle_types from existing rows
UPDATE accident_events
SET vehicle_types = (
  SELECT json_agg(DISTINCT elem->>'class')
  FROM   json_array_elements(vehicles::json) AS elem
)
WHERE vehicle_types IS NULL
  AND vehicles IS NOT NULL
  AND vehicles <> 'null';

-- Back-fill involves_person
UPDATE accident_events
SET involves_person = (vehicle_types::jsonb @> '"person"'::jsonb)
WHERE vehicle_types IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ae_involves_person ON accident_events (involves_person);
CREATE INDEX IF NOT EXISTS idx_ae_status_person   ON accident_events (status, involves_person);
CREATE INDEX IF NOT EXISTS idx_ae_camera_status   ON accident_events (camera_id, status);
```

---

## Common Queries

> **SQLite note:** Replace `NOW()` with `datetime('now')`, `INTERVAL '1 hour'` with `datetime('now', '-1 hour')`,
> `CURRENT_DATE` with `date('now')`, and `DATE_TRUNC('week', col)` with `strftime('%Y-%W', col)`.
> `::jsonb`, `::json`, and `json_array_elements()` are PostgreSQL-only — use JSON functions or application-level parsing in SQLite.

---

### Live Alert Feed

```sql
-- Active confirmed accidents (newest first)
SELECT id, camera_id, detected_at, vehicle_types, involves_person,
       confidence, zone_name, snapshot_path, clip_path
FROM   accident_events
WHERE  status = 'confirmed'
ORDER  BY detected_at DESC
LIMIT  20;
```

```sql
-- Confirmed accidents in the last hour  (PostgreSQL)
SELECT *
FROM   accident_events
WHERE  status = 'confirmed'
  AND  detected_at >= NOW() - INTERVAL '1 hour'
ORDER  BY detected_at DESC;

-- SQLite equivalent
SELECT *
FROM   accident_events
WHERE  status = 'confirmed'
  AND  detected_at >= datetime('now', '-1 hour')
ORDER  BY detected_at DESC;
```

---

### Clip & Snapshot Files

```sql
-- All clips saved today with their file path  (SQLite)
SELECT id, camera_id, detected_at, clip_path,
       'backend/clips/' || clip_path AS full_path
FROM   accident_events
WHERE  clip_path IS NOT NULL
  AND  date(detected_at) = date('now')
ORDER  BY detected_at DESC;
```

```sql
-- Confirmed accidents still missing a clip (deferred save may have failed)
SELECT id, camera_id, detected_at, confidence
FROM   accident_events
WHERE  status = 'confirmed'
  AND  clip_path IS NULL
  AND  detected_at < datetime('now', '-30 seconds')
ORDER  BY detected_at DESC;
```

```sql
-- Count clips vs snapshots saved
SELECT
  COUNT(*)                                                   AS total_events,
  SUM(CASE WHEN clip_path IS NOT NULL THEN 1 ELSE 0 END)    AS with_clip,
  SUM(CASE WHEN snapshot_path IS NOT NULL THEN 1 ELSE 0 END) AS with_snapshot
FROM accident_events;
```

```sql
-- List all clip filenames (for disk audit / cleanup)
SELECT id, camera_id, detected_at, status, clip_path
FROM   accident_events
WHERE  clip_path IS NOT NULL
ORDER  BY detected_at DESC;
```

---

### Pedestrian / Person-Involved Accidents

```sql
-- All confirmed accidents involving a person
SELECT id, camera_id, detected_at, vehicle_types, confidence, zone_name, clip_path
FROM   accident_events
WHERE  status = 'confirmed'
  AND  involves_person = 1          -- use TRUE in PostgreSQL
ORDER  BY detected_at DESC;
```

```sql
-- Count: person-involved vs vehicle-only accidents today  (SQLite)
SELECT
  involves_person,
  COUNT(*) AS total
FROM   accident_events
WHERE  date(detected_at) = date('now')
GROUP  BY involves_person;
```

---

### Pending Review

```sql
-- Pending events, newest first
SELECT id, camera_id, detected_at, confidence, vehicle_types, involves_person
FROM   accident_events
WHERE  status = 'pending'
ORDER  BY detected_at DESC
LIMIT  50;
```

```sql
-- High-confidence pending events (near auto-confirm threshold)
SELECT id, camera_id, detected_at, confidence, vehicle_types
FROM   accident_events
WHERE  status = 'pending'
  AND  confidence >= 0.75
ORDER  BY confidence DESC;
```

---

### Vehicle Type Breakdown

```sql
-- Accidents by vehicle class combination (top patterns)
SELECT vehicle_types, COUNT(*) AS occurrences
FROM   accident_events
WHERE  status IN ('confirmed', 'pending')
  AND  vehicle_types IS NOT NULL
GROUP  BY vehicle_types
ORDER  BY occurrences DESC
LIMIT  20;
```

```sql
-- Detection frequency per object class last 7 days  (SQLite)
SELECT object_class, COUNT(*) AS detections
FROM   detection_events
WHERE  detected_at >= datetime('now', '-7 days')
GROUP  BY object_class
ORDER  BY detections DESC;
```

---

### Per-Camera Analytics

```sql
-- Accident count per camera with person-involved breakdown
SELECT
  c.id           AS camera_id,
  c.display_name,
  z.name         AS zone,
  COUNT(ae.id)   AS total_accidents,
  SUM(ae.involves_person) AS person_accidents,
  MAX(ae.detected_at)     AS last_accident
FROM      cameras c
LEFT JOIN zones          z  ON z.id  = c.zone_id
LEFT JOIN accident_events ae ON ae.camera_id = c.id
                             AND ae.status IN ('confirmed','cleared','dispatched')
GROUP BY  c.id, c.display_name, z.name
ORDER BY  total_accidents DESC;
```

```sql
-- Cameras with no confirmed accidents in last 30 days  (SQLite)
SELECT c.id, c.display_name, c.status
FROM   cameras c
WHERE  c.id NOT IN (
  SELECT DISTINCT camera_id
  FROM   accident_events
  WHERE  detected_at >= datetime('now', '-30 days')
    AND  status = 'confirmed'
);
```

---

### Reviewer Actions / Audit

```sql
-- Dispatch and clear history today  (SQLite)
SELECT id, camera_id, detected_at, status, vehicle_types, involves_person, zone_name
FROM   accident_events
WHERE  status IN ('cleared','dispatched')
  AND  date(detected_at) = date('now')
ORDER  BY detected_at DESC;
```

```sql
-- Rejected (false positive) events — used for model learning feedback
SELECT id, camera_id, detected_at, confidence, vehicle_types, snapshot_path
FROM   accident_events
WHERE  status = 'rejected'
ORDER  BY detected_at DESC
LIMIT  50;
```

```sql
-- False positive rate per camera  (PostgreSQL)
SELECT
  camera_id,
  COUNT(*)                                                  AS reviewed,
  SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END)     AS false_positives,
  ROUND(
    100.0 * SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) / COUNT(*),
    1
  )                                                         AS fp_rate_pct
FROM   accident_events
WHERE  status IN ('confirmed','rejected','cleared','dispatched')
GROUP  BY camera_id
ORDER  BY fp_rate_pct DESC;
```

---

### Trend / Time-Series

```sql
-- Accidents per day, last 14 days  (SQLite)
SELECT
  date(detected_at)   AS day,
  COUNT(*)            AS accidents,
  SUM(involves_person) AS with_person
FROM   accident_events
WHERE  detected_at >= datetime('now', '-14 days')
  AND  status IN ('confirmed','cleared','dispatched')
GROUP  BY day
ORDER  BY day;
```

```sql
-- Accidents by hour of day  (SQLite)
SELECT
  CAST(strftime('%H', detected_at) AS INTEGER) AS hour_of_day,
  COUNT(*)                                      AS accidents
FROM   accident_events
WHERE  status IN ('confirmed','cleared','dispatched')
GROUP  BY hour_of_day
ORDER  BY hour_of_day;
```

```sql
-- Weekly accident summary per zone  (PostgreSQL)
SELECT
  z.name                              AS zone,
  DATE_TRUNC('week', ae.detected_at)  AS week_start,
  COUNT(*)                            AS accidents,
  SUM(CASE WHEN ae.involves_person THEN 1 ELSE 0 END) AS person_involved
FROM      accident_events ae
JOIN      cameras c ON c.id  = ae.camera_id
LEFT JOIN zones   z ON z.id  = c.zone_id
WHERE     ae.status IN ('confirmed','cleared','dispatched')
GROUP BY  z.name, week_start
ORDER BY  week_start DESC, accidents DESC;
```

---

### Online Learning / Model Quality

```sql
-- Confidence score distribution for confirmed accidents
SELECT
  ROUND(confidence, 1) AS conf_bucket,
  COUNT(*)             AS events
FROM   accident_events
WHERE  status = 'confirmed'
GROUP  BY conf_bucket
ORDER  BY conf_bucket;
```

```sql
-- Human feedback breakdown (confirm vs reject — model training signal)
SELECT
  status,
  COUNT(*) AS total,
  SUM(involves_person) AS person_cases
FROM   accident_events
WHERE  status IN ('confirmed','rejected')
GROUP  BY status;
```

---

### Alerts

```sql
-- Critical alerts last 24 h  (SQLite)
SELECT a.id, a.message, a.created_at, c.display_name AS camera
FROM   alerts a
LEFT JOIN cameras c ON c.id = a.camera_id
WHERE  a.severity = 'critical'
  AND  a.created_at >= datetime('now', '-24 hours')
ORDER  BY a.created_at DESC;
```

```sql
-- Plate detections (OCR results)
SELECT camera_id, plate, detected_at, confidence
FROM   detection_events
WHERE  plate IS NOT NULL
  AND  plate <> ''
ORDER  BY detected_at DESC
LIMIT  100;
```

---

### Responders

```sql
SELECT id, name, role, status FROM responders WHERE status = 'available' ORDER BY role;
```

```sql
SELECT status, COUNT(*) AS count FROM responders GROUP BY status;
```

---

## Quick Maintenance

```sql
-- Purge rejected events older than 90 days  (SQLite)
DELETE FROM accident_events
WHERE  status = 'rejected'
  AND  detected_at < datetime('now', '-90 days');
```

```sql
-- Manually promote a pending event to confirmed
UPDATE accident_events SET status = 'confirmed' WHERE id = <event_id>;
```

```sql
-- All cameras with zone
SELECT c.id, c.display_name, c.status, z.name AS zone, c.stream_url
FROM   cameras c
LEFT JOIN zones z ON z.id = c.zone_id
ORDER  BY z.name, c.display_name;
```

```sql
-- Detections per camera today  (SQLite)
SELECT camera_id, COUNT(*) AS detections
FROM   detection_events
WHERE  date(detected_at) = date('now')
GROUP  BY camera_id
ORDER  BY detections DESC;
```
