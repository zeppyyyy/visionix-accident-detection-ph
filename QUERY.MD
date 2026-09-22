# ResQ — Database Infrastructure & Schema

## Overview

**Database:** PostgreSQL 15+
**Deployment:** Single-node (LGU server) with daily `pg_dump` backups
**Extensions required:** `pgcrypto` · `pg_trgm` · `vector` (pgvector)

---

## How to Create the Database in pgAdmin

1. Open **pgAdmin 4** → connect to your server
2. Right-click **Databases** → **Create** → name it `resq` → Save
3. Click the `resq` database → open **Query Tool** (toolbar or <kbd>Alt+Shift+Q</kbd>)
4. Paste the **entire script below** and press <kbd>F5</kbd> (Run)

> **pgvector prerequisite** — the `vector` extension must be installed on your PostgreSQL server before running this script.
> Install guide: https://github.com/pgvector/pgvector#installation

---

## Complete Setup Script

```sql
-- =============================================================
--  ResQ — Full PostgreSQL Setup Script
--  PostgreSQL 15+  |  pgAdmin 4
--
--  Run once on a fresh "resq" database.
--  Safe to re-run: all statements use IF NOT EXISTS / idempotent guards.
-- =============================================================

-- ── Extensions ────────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- GIN fuzzy plate-number search
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector: RAG knowledge embeddings

-- ── Enum Types ────────────────────────────────────────────────────────────────
DO $$ BEGIN

  CREATE TYPE camera_status       AS ENUM ('online', 'degraded', 'offline');
  CREATE TYPE incident_status     AS ENUM ('open', 'resolved');
  CREATE TYPE accident_status     AS ENUM ('pending', 'confirmed', 'rejected', 'escalated');
  CREATE TYPE severity_level      AS ENUM ('critical', 'warning', 'resolved');
  CREATE TYPE alert_severity      AS ENUM ('critical', 'warning');
  CREATE TYPE responder_status    AS ENUM ('available', 'responding', 'off-duty');
  CREATE TYPE user_role           AS ENUM ('admin', 'operator');
  CREATE TYPE message_role        AS ENUM ('user', 'agent');
  CREATE TYPE vehicle_class       AS ENUM ('car', 'motorcycle', 'truck', 'bus', 'tricycle',
                                           'van', 'jeepney', 'bicycle', 'unknown');
  CREATE TYPE vehicle_color       AS ENUM ('white', 'black', 'silver', 'gray', 'red', 'blue',
                                           'green', 'yellow', 'orange', 'brown', 'maroon',
                                           'gold', 'beige', 'unknown');
  CREATE TYPE notification_type   AS ENUM ('email', 'push', 'sms', 'in_app');
  CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'failed', 'delivered');
  CREATE TYPE training_status     AS ENUM ('running', 'completed', 'failed', 'cancelled');
  CREATE TYPE training_phase      AS ENUM ('phase1', 'phase2');

EXCEPTION WHEN duplicate_object THEN NULL;  -- skip if types already exist
END $$;

-- ── Tables (dependency order) ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(255),
  role          user_role    NOT NULL DEFAULT 'operator',
  notify_email  BOOLEAN      NOT NULL DEFAULT true,
  notify_push   BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  last_login    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS zones (
  id         SERIAL       PRIMARY KEY,
  name       VARCHAR(100) NOT NULL UNIQUE,    -- 'Purok 1' … 'Purok 4'
  active     BOOLEAN      NOT NULL DEFAULT true,
  color      CHAR(7),                          -- hex '#008080'
  bounds     JSONB,                            -- [[lat,lng], ...] polygon vertices
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cameras (
  id              VARCHAR(20)   PRIMARY KEY,   -- 'CAM-A1A967', 'CCTV01', …
  zone_id         INTEGER       REFERENCES zones(id) ON DELETE SET NULL,
  display_name    VARCHAR(100),
  stream_url      VARCHAR(500),                -- rtsp:// or http:// source URL
  protocol        VARCHAR(10)   DEFAULT 'rtsp',
  ip_address      VARCHAR(45),
  latitude        NUMERIC(10,7),
  longitude       NUMERIC(10,7),
  resolution      VARCHAR(30),                 -- '1080p (1920×1080)'
  fps             SMALLINT      NOT NULL DEFAULT 30,
  status          camera_status NOT NULL DEFAULT 'online',
  signal_strength SMALLINT      CHECK (signal_strength BETWEEN 0 AND 100),
  storage_used    SMALLINT      CHECK (storage_used   BETWEEN 0 AND 100),
  bitrate_mbps    NUMERIC(5,2),
  latency_ms      SMALLINT,
  packet_loss_pct NUMERIC(5,2),
  uptime_since    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS detection_events (
  id               BIGSERIAL     PRIMARY KEY,
  camera_id        VARCHAR(20)   NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  detected_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- YOLO detection
  object_class     vehicle_class NOT NULL DEFAULT 'unknown',
  confidence       NUMERIC(5,4),               -- YOLO confidence [0,1]
  bbox             JSONB,                       -- {"x1":…,"y1":…,"x2":…,"y2":…}
  tracker_id       INTEGER,                    -- multi-object tracker ID

  -- Plate reading (EasyOCR)
  plate_number     VARCHAR(20),
  plate_confidence NUMERIC(5,4),

  -- Color detection
  color            vehicle_color DEFAULT 'unknown',
  color_confidence NUMERIC(5,4),
  color_rgb        CHAR(7),                    -- dominant hex '#RRGGBB'

  -- Frame metadata
  frame_width      SMALLINT,
  frame_height     SMALLINT
);

CREATE TABLE IF NOT EXISTS accident_events (
  id                   BIGSERIAL       PRIMARY KEY,
  camera_id            VARCHAR(20)     NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  detected_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  status               accident_status NOT NULL DEFAULT 'pending',

  -- Confidence scores
  confidence           NUMERIC(5,4),           -- blended (CNN×0.65 + heuristic×0.35)
  cnn_confidence       NUMERIC(5,4),           -- raw CNN model output
  heuristic_confidence NUMERIC(5,4),           -- collision analyzer score

  -- Spatial
  zone_name            VARCHAR(100),
  collision_bbox       JSONB,                  -- {"x1":…,"y1":…,"x2":…,"y2":…}
  frame_width          SMALLINT,
  frame_height         SMALLINT,

  -- Saved media
  snapshot_path        VARCHAR(500),           -- relative path under backend/snapshots/
  clip_path            VARCHAR(500),           -- relative path under backend/clips/
  clip_duration_s      SMALLINT,
  clip_size_mb         NUMERIC(8,2),

  -- Human review
  reviewed_by          UUID            REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at          TIMESTAMPTZ,
  review_note          TEXT,

  -- Notification tracking
  notification_sent_at TIMESTAMPTZ,

  created_at           TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incident_vehicles (
  id                   BIGSERIAL     PRIMARY KEY,
  accident_event_id    BIGINT        NOT NULL REFERENCES accident_events(id) ON DELETE CASCADE,

  vehicle_class        vehicle_class NOT NULL DEFAULT 'unknown',
  color                vehicle_color DEFAULT 'unknown',
  color_rgb            CHAR(7),
  color_confidence     NUMERIC(5,4),

  plate_number         VARCHAR(20),
  plate_confidence     NUMERIC(5,4),
  plate_raw_text       VARCHAR(50),            -- unprocessed OCR before cleanup

  bbox                 JSONB,
  tracker_id           INTEGER,
  detection_confidence NUMERIC(5,4),

  detected_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidents (
  id                VARCHAR(10)     PRIMARY KEY,    -- 'INC001', 'INC002', …
  accident_event_id BIGINT          REFERENCES accident_events(id) ON DELETE SET NULL,
  title             VARCHAR(255)    NOT NULL,
  description       TEXT,
  severity          severity_level  NOT NULL,
  camera_id         VARCHAR(20)     REFERENCES cameras(id)  ON DELETE SET NULL,
  zone_id           INTEGER         REFERENCES zones(id)    ON DELETE SET NULL,
  latitude          NUMERIC(10,7),
  longitude         NUMERIC(10,7),
  detected_at       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  status            incident_status NOT NULL DEFAULT 'open',
  response_min      NUMERIC(6,2),               -- minutes: detection → responder arrival
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incident_plates (
  id           SERIAL       PRIMARY KEY,
  incident_id  VARCHAR(10)  NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  plate_number VARCHAR(20)  NOT NULL,
  confidence   NUMERIC(5,2),                   -- 0–100 %
  detected_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS video_clips (
  id                SERIAL       PRIMARY KEY,
  accident_event_id BIGINT       REFERENCES accident_events(id) ON DELETE CASCADE,
  incident_id       VARCHAR(10)  REFERENCES incidents(id)       ON DELETE SET NULL,
  camera_id         VARCHAR(20)  REFERENCES cameras(id)         ON DELETE SET NULL,
  filename          VARCHAR(255) NOT NULL UNIQUE,   -- 'CAM_20260521_152300.mp4'
  storage_path      VARCHAR(500),
  duration_seconds  SMALLINT,
  file_size_mb      NUMERIC(8,2),
  recorded_at       TIMESTAMPTZ  NOT NULL,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id                VARCHAR(10)    PRIMARY KEY,   -- 'ALT001', …
  accident_event_id BIGINT         REFERENCES accident_events(id) ON DELETE CASCADE,
  incident_id       VARCHAR(10)    REFERENCES incidents(id)       ON DELETE CASCADE,
  camera_id         VARCHAR(20)    REFERENCES cameras(id)         ON DELETE SET NULL,
  type              VARCHAR(255)   NOT NULL,       -- 'Vehicle Collision Detected'
  message           TEXT,
  severity          alert_severity NOT NULL,
  status            VARCHAR(20)    NOT NULL DEFAULT 'active',   -- 'active' | 'resolved'
  detected_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  dismissed_at      TIMESTAMPTZ,
  dismissed_by      UUID           REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id                BIGSERIAL           PRIMARY KEY,
  accident_event_id BIGINT              NOT NULL REFERENCES accident_events(id) ON DELETE CASCADE,
  alert_id          VARCHAR(10)         REFERENCES alerts(id) ON DELETE SET NULL,

  recipient_user_id UUID                REFERENCES users(id) ON DELETE SET NULL,
  recipient_email   VARCHAR(255),
  recipient_phone   VARCHAR(30),

  type              notification_type   NOT NULL DEFAULT 'email',
  subject           VARCHAR(500),
  body              TEXT,

  clip_path         VARCHAR(500),
  clip_url          VARCHAR(1000),      -- signed/public URL if served via CDN

  status            notification_status NOT NULL DEFAULT 'pending',
  sent_at           TIMESTAMPTZ,
  delivered_at      TIMESTAMPTZ,
  error_message     TEXT,

  created_at        TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS responders (
  id         UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(255)     NOT NULL,
  role       VARCHAR(100),               -- 'Police Officer', 'Paramedic', 'Firefighter'
  status     responder_status NOT NULL DEFAULT 'available',
  contact    VARCHAR(50),
  created_at TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_training_runs (
  id               SERIAL          PRIMARY KEY,
  run_name         VARCHAR(255)    NOT NULL,        -- 'mobilenet_v2_run3'
  backbone         VARCHAR(50)     NOT NULL DEFAULT 'mobilenet_v2',
  input_size       SMALLINT        NOT NULL DEFAULT 160,
  batch_size       SMALLINT        NOT NULL DEFAULT 8,
  initial_lr       NUMERIC(10,8)   NOT NULL DEFAULT 0.001,
  fine_tune_lr     NUMERIC(10,8),
  epochs           SMALLINT        NOT NULL DEFAULT 30,
  fine_tune_epochs SMALLINT,
  patience         SMALLINT        NOT NULL DEFAULT 7,
  augmentation     BOOLEAN         NOT NULL DEFAULT false,
  mixed_precision  BOOLEAN         NOT NULL DEFAULT false,
  dataset_dir      VARCHAR(500),
  train_samples    INTEGER,
  val_samples      INTEGER,
  test_samples     INTEGER,
  class_weights    JSONB,                           -- {"0": 0.94, "1": 1.07}
  status           training_status NOT NULL DEFAULT 'running',
  model_path       VARCHAR(500),
  notes            TEXT,
  started_at       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  finished_at      TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS model_epoch_metrics (
  id                  BIGSERIAL      PRIMARY KEY,
  run_id              INTEGER        NOT NULL REFERENCES model_training_runs(id) ON DELETE CASCADE,
  phase               training_phase NOT NULL,
  epoch               SMALLINT       NOT NULL,

  loss                NUMERIC(8,6),
  binary_accuracy     NUMERIC(8,6),
  precision           NUMERIC(8,6),
  recall              NUMERIC(8,6),
  auc                 NUMERIC(8,6),

  val_loss            NUMERIC(8,6),
  val_binary_accuracy NUMERIC(8,6),
  val_precision       NUMERIC(8,6),
  val_recall          NUMERIC(8,6),
  val_auc             NUMERIC(8,6),

  epoch_seconds       NUMERIC(8,2),
  recorded_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_evaluations (
  id               SERIAL       PRIMARY KEY,
  run_id           INTEGER      NOT NULL UNIQUE REFERENCES model_training_runs(id) ON DELETE CASCADE,

  accuracy         NUMERIC(8,6) NOT NULL,
  precision        NUMERIC(8,6) NOT NULL,
  recall           NUMERIC(8,6) NOT NULL,
  f1_score         NUMERIC(8,6) NOT NULL,
  auc              NUMERIC(8,6) NOT NULL,

  confusion_matrix JSONB,       -- {"tp":…,"tn":…,"fp":…,"fn":…}
  class_report     JSONB,       -- [{"class":"Accident","precision":…,"recall":…,"f1":…},…]

  test_samples     INTEGER,
  evaluated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Chat & RAG ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS chat_sessions (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID         NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role       message_role NOT NULL,    -- 'user' | 'agent'
  content    TEXT         NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Stores text embeddings for semantic (vector) search by the RAG chatbot.
-- Each row is a chunk of text derived from an accident event, incident, or
-- system record, together with its embedding vector from nomic-embed-text.
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(50) NOT NULL,    -- 'accident' | 'incident' | 'camera' | 'system'
  source_id   TEXT,                    -- PK of the originating record (stored as text)
  content     TEXT        NOT NULL,    -- plain-text representation that was embedded
  embedding   vector(768),             -- nomic-embed-text output dimension = 768
  metadata    JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ───────────────────────────────────────────────────────────────────

-- Cameras
CREATE INDEX IF NOT EXISTS idx_cameras_zone_id ON cameras(zone_id);
CREATE INDEX IF NOT EXISTS idx_cameras_status  ON cameras(status);

-- Detection events (high-volume table)
CREATE INDEX IF NOT EXISTS idx_detection_camera_time  ON detection_events(camera_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_detection_plate        ON detection_events(plate_number) WHERE plate_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_detection_class        ON detection_events(object_class);

-- Accident events
CREATE INDEX IF NOT EXISTS idx_accident_camera_time   ON accident_events(camera_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_accident_status        ON accident_events(status);
CREATE INDEX IF NOT EXISTS idx_accident_detected_at   ON accident_events(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_accident_confidence    ON accident_events(confidence DESC);

-- Incident vehicles
CREATE INDEX IF NOT EXISTS idx_vehicles_accident      ON incident_vehicles(accident_event_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_plate         ON incident_vehicles(plate_number) WHERE plate_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_vehicles_color         ON incident_vehicles(color);
CREATE INDEX IF NOT EXISTS idx_vehicles_class         ON incident_vehicles(vehicle_class);

-- Incidents
CREATE INDEX IF NOT EXISTS idx_incidents_detected_at  ON incidents(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_camera_id    ON incidents(camera_id);
CREATE INDEX IF NOT EXISTS idx_incidents_zone_id      ON incidents(zone_id);
CREATE INDEX IF NOT EXISTS idx_incidents_severity     ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_status       ON incidents(status);

-- Incident plates
CREATE INDEX IF NOT EXISTS idx_plates_incident_id     ON incident_plates(incident_id);
CREATE INDEX IF NOT EXISTS idx_plates_number          ON incident_plates(plate_number);

-- Alerts
CREATE INDEX IF NOT EXISTS idx_alerts_active          ON alerts(detected_at DESC) WHERE dismissed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_alerts_camera_id       ON alerts(camera_id);

-- Notifications
CREATE INDEX IF NOT EXISTS idx_notif_accident         ON notifications(accident_event_id);
CREATE INDEX IF NOT EXISTS idx_notif_status           ON notifications(status) WHERE status IN ('pending','failed');
CREATE INDEX IF NOT EXISTS idx_notif_user             ON notifications(recipient_user_id);

-- AI training
CREATE INDEX IF NOT EXISTS idx_epoch_metrics_run      ON model_epoch_metrics(run_id, phase, epoch);
CREATE INDEX IF NOT EXISTS idx_eval_run               ON model_evaluations(run_id);

-- Chat
CREATE INDEX IF NOT EXISTS idx_chat_messages_session  ON chat_messages(session_id, created_at);

-- Knowledge chunks: source lookup
CREATE INDEX IF NOT EXISTS idx_chunks_source          ON knowledge_chunks(source_type, source_id);

-- Fuzzy plate search (pg_trgm GIN)
CREATE INDEX IF NOT EXISTS idx_detection_plate_trgm   ON detection_events  USING GIN (plate_number gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_vehicles_plate_trgm    ON incident_vehicles  USING GIN (plate_number gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_incplates_trgm         ON incident_plates    USING GIN (plate_number gin_trgm_ops);

-- pgvector ANN index for RAG similarity search (IVFFlat, cosine)
-- TIP: create this AFTER bulk-inserting your initial chunks for better clustering.
-- Use CONCURRENTLY on a live database to avoid locking.
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding    ON knowledge_chunks
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
```

---

## Entity Relationship Summary

```
users
  └── alerts (dismissed_by)
  └── accident_events (reviewed_by)
  └── notifications (recipient_user_id)
  └── chat_sessions ──── chat_messages

zones
  └── cameras
        └── detection_events
        └── accident_events ──── incident_vehicles
              └── video_clips
              └── notifications
              └── alerts
        └── incidents ──── incident_plates
              └── video_clips (legacy)

responders        (standalone — assigned manually per incident)

model_training_runs
  └── model_epoch_metrics
  └── model_evaluations

knowledge_chunks  (RAG vector store — populated by the chatbot indexer)
```

---

## Schema Explanations

### Normalization (3NF)
Every non-key column depends only on the primary key of its own table, not on other non-key columns.
- Vehicle details live in `incident_vehicles`, not duplicated in `accident_events`.
- Camera metadata lives in `cameras`; events only store the FK `camera_id`.
- Zone info lives in `zones`; cameras carry `zone_id`, not the zone name.

### Indexing Strategy
| Index type | Where | Why |
|---|---|---|
| B-Tree | `detected_at DESC`, `status`, `confidence` | Fast range scans and filters on the dashboard |
| Partial B-Tree | `plate_number WHERE plate_number IS NOT NULL` | Skips the majority of NULL rows, much smaller index |
| GIN trgm | `plate_number` (3 tables) | Sub-50ms fuzzy `ILIKE '%ABC%'` search across millions of rows |
| IVFFlat (pgvector) | `knowledge_chunks.embedding` | Approximate nearest-neighbour (ANN) semantic search for RAG |

### Scalability
- `detection_events` and `accident_events` use `BIGSERIAL` to handle billions of rows.
- The IVFFlat index (`lists = 100`) stays fast up to ~1M chunks; increase `lists` at larger scale.
- For time-series partitioning at very high volume, partition `detection_events` by month on `detected_at`.

### Concurrency (MVCC)
PostgreSQL uses Multi-Version Concurrency Control — readers never block writers.
- `SELECT` queries on the dashboard never lock the detection pipeline's `INSERT` operations.
- `TIMESTAMPTZ` with `DEFAULT NOW()` ensures clock-safe inserts from multiple processes.
- `ON DELETE CASCADE` keeps child rows consistent without manual cleanup transactions.

---

## Analytics Queries

---

### Dashboard — Active accident summary (KPI strip)

```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'confirmed' AND detected_at >= NOW() - INTERVAL '24 hours') AS active_accidents,
  COUNT(*) FILTER (WHERE status = 'pending')                                                   AS pending_review,
  COUNT(*) FILTER (WHERE status = 'confirmed' AND detected_at >= NOW() - INTERVAL '30 days')  AS confirmed_30d,
  COUNT(*) FILTER (WHERE status = 'rejected'  AND detected_at >= NOW() - INTERVAL '30 days')  AS rejected_30d
FROM accident_events;
```

---

### Dashboard — Camera fleet status

```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'online')   AS online,
  COUNT(*) FILTER (WHERE status = 'degraded') AS degraded,
  COUNT(*) FILTER (WHERE status = 'offline')  AS offline,
  COUNT(*)                                     AS total
FROM cameras;
```

---

### Dashboard — Live alert feed (last 20 undismissed)

```sql
SELECT
  a.id,
  a.type,
  a.severity,
  a.camera_id,
  c.display_name   AS camera_name,
  ae.zone_name,
  ae.snapshot_path,
  a.detected_at
FROM alerts a
JOIN accident_events ae ON ae.id = a.accident_event_id
JOIN cameras          c  ON c.id = a.camera_id
WHERE a.dismissed_at IS NULL
ORDER BY a.detected_at DESC
LIMIT 20;
```

---

### Accident detail — full info with vehicles

```sql
SELECT
  ae.id,
  ae.camera_id,
  c.display_name            AS camera_name,
  ae.zone_name,
  ae.detected_at,
  ae.status,
  ae.confidence,
  ae.cnn_confidence,
  ae.heuristic_confidence,
  ae.snapshot_path,
  ae.clip_path,
  ae.clip_duration_s,
  ae.clip_size_mb,
  ae.reviewed_at,
  u.full_name               AS reviewed_by,
  ae.review_note,
  JSON_AGG(
    JSON_BUILD_OBJECT(
      'vehicle_class',    iv.vehicle_class,
      'color',            iv.color,
      'color_rgb',        iv.color_rgb,
      'plate_number',     iv.plate_number,
      'plate_confidence', iv.plate_confidence,
      'confidence',       iv.detection_confidence
    ) ORDER BY iv.id
  ) FILTER (WHERE iv.id IS NOT NULL) AS vehicles
FROM accident_events ae
JOIN cameras           c  ON c.id  = ae.camera_id
LEFT JOIN users        u  ON u.id  = ae.reviewed_by
LEFT JOIN incident_vehicles iv ON iv.accident_event_id = ae.id
WHERE ae.id = $1
GROUP BY ae.id, c.display_name, u.full_name;
```

---

### Plate number search (across accident vehicles and detection events)

```sql
SELECT
  'accident'          AS source,
  iv.plate_number,
  iv.vehicle_class,
  iv.color,
  iv.plate_confidence,
  ae.detected_at,
  ae.camera_id,
  ae.zone_name,
  ae.status           AS event_status,
  ae.snapshot_path,
  ae.clip_path
FROM incident_vehicles iv
JOIN accident_events ae ON ae.id = iv.accident_event_id
WHERE iv.plate_number ILIKE '%' || $1 || '%'

UNION ALL

SELECT
  'detection'         AS source,
  de.plate_number,
  de.object_class     AS vehicle_class,
  de.color::text,
  de.plate_confidence,
  de.detected_at,
  de.camera_id,
  NULL                AS zone_name,
  NULL                AS event_status,
  NULL                AS snapshot_path,
  NULL                AS clip_path
FROM detection_events de
WHERE de.plate_number ILIKE '%' || $1 || '%'

ORDER BY detected_at DESC
LIMIT 100;
```

---

### Vehicle color breakdown — last 30 days

```sql
SELECT
  iv.color,
  COUNT(*)                         AS vehicle_count,
  COUNT(DISTINCT iv.accident_event_id) AS incident_count
FROM incident_vehicles iv
JOIN accident_events ae ON ae.id = iv.accident_event_id
WHERE ae.detected_at >= NOW() - INTERVAL '30 days'
  AND ae.status = 'confirmed'
GROUP BY iv.color
ORDER BY vehicle_count DESC;
```

---

### Vehicle class breakdown — last 30 days

```sql
SELECT
  iv.vehicle_class,
  COUNT(*)                              AS vehicle_count,
  COUNT(DISTINCT iv.accident_event_id)  AS incident_count,
  ROUND(AVG(iv.detection_confidence)*100, 1) AS avg_confidence_pct
FROM incident_vehicles iv
JOIN accident_events ae ON ae.id = iv.accident_event_id
WHERE ae.detected_at >= NOW() - INTERVAL '30 days'
  AND ae.status = 'confirmed'
GROUP BY iv.vehicle_class
ORDER BY vehicle_count DESC;
```

---

### Incident trend — daily count for last 30 days

```sql
SELECT
  DATE(ae.detected_at AT TIME ZONE 'Asia/Manila') AS day,
  COUNT(*) FILTER (WHERE ae.status = 'confirmed')  AS confirmed,
  COUNT(*) FILTER (WHERE ae.status = 'pending')    AS pending
FROM accident_events ae
WHERE ae.detected_at >= NOW() - INTERVAL '30 days'
GROUP BY day
ORDER BY day;
```

---

### Severity breakdown for a given period

```sql
SELECT
  SUM(CASE WHEN i.severity = 'critical' THEN 1 ELSE 0 END) AS critical,
  SUM(CASE WHEN i.severity = 'warning'  THEN 1 ELSE 0 END) AS warning,
  SUM(CASE WHEN i.status   = 'resolved' THEN 1 ELSE 0 END) AS resolved
FROM incidents i
WHERE i.detected_at >= NOW() - INTERVAL '30 days';
```

---

### Zone activity — incident count by zone

```sql
SELECT
  z.name                                              AS zone,
  COUNT(ae.id) FILTER (WHERE ae.status = 'confirmed') AS confirmed,
  COUNT(ae.id) FILTER (WHERE ae.status = 'pending')   AS pending
FROM zones z
LEFT JOIN cameras         c  ON c.zone_id   = z.id
LEFT JOIN accident_events ae ON ae.camera_id = c.id
  AND ae.detected_at >= NOW() - INTERVAL '30 days'
GROUP BY z.id, z.name
ORDER BY confirmed DESC;
```

---

### Camera performance table

```sql
SELECT
  c.id,
  c.display_name,
  z.name                    AS zone,
  c.status,
  c.signal_strength,
  c.storage_used,
  ROUND(
    EXTRACT(EPOCH FROM (NOW() - c.uptime_since)) / 86400.0, 1
  )                         AS uptime_days,
  COUNT(ae.id)              AS total_events,
  COUNT(ae.id) FILTER (WHERE ae.status = 'confirmed') AS confirmed_accidents,
  MAX(ae.detected_at)       AS last_event
FROM cameras c
LEFT JOIN zones           z  ON z.id  = c.zone_id
LEFT JOIN accident_events ae ON ae.camera_id = c.id
GROUP BY c.id, z.name
ORDER BY c.id;
```

---

### Response time distribution (last 30 days)

```sql
SELECT
  CASE
    WHEN i.response_min <  5  THEN '< 5 min'
    WHEN i.response_min < 10  THEN '5–10 min'
    WHEN i.response_min < 15  THEN '10–15 min'
    ELSE '15+ min'
  END                       AS bucket,
  COUNT(*)                  AS count
FROM incidents i
WHERE i.detected_at >= NOW() - INTERVAL '30 days'
  AND i.response_min IS NOT NULL
GROUP BY bucket
ORDER BY MIN(i.response_min);
```

---

### Average response time (last 30 days)

```sql
SELECT ROUND(AVG(response_min), 1) AS avg_response_min
FROM incidents
WHERE detected_at >= NOW() - INTERVAL '30 days'
  AND response_min IS NOT NULL;
```

---

### Camera uptime percentage

```sql
SELECT
  id,
  display_name,
  status,
  CASE
    WHEN uptime_since IS NULL THEN 0
    ELSE ROUND(
      100.0 * EXTRACT(EPOCH FROM (NOW() - uptime_since))
             / EXTRACT(EPOCH FROM (NOW() - created_at)), 1
    )
  END AS uptime_pct
FROM cameras
ORDER BY id;
```

---

### Incident log with plates, colors, and clip availability

```sql
SELECT
  ae.id             AS event_id,
  ae.camera_id,
  ae.zone_name,
  ae.detected_at,
  ae.status,
  ae.confidence,
  ae.snapshot_path,
  ae.clip_path,
  ae.clip_duration_s,
  COALESCE(
    JSON_AGG(
      JSON_BUILD_OBJECT(
        'plate', iv.plate_number,
        'color', iv.color,
        'class', iv.vehicle_class
      ) ORDER BY iv.id
    ) FILTER (WHERE iv.id IS NOT NULL),
    '[]'
  )                 AS vehicles
FROM accident_events ae
LEFT JOIN incident_vehicles iv ON iv.accident_event_id = ae.id
WHERE ae.detected_at >= NOW() - INTERVAL '30 days'
GROUP BY ae.id
ORDER BY ae.detected_at DESC;
```

---

### Notification delivery status

```sql
SELECT
  n.type,
  n.status,
  COUNT(*)          AS count,
  COUNT(*) FILTER (WHERE n.clip_path IS NOT NULL) AS with_clip
FROM notifications n
WHERE n.created_at >= NOW() - INTERVAL '30 days'
GROUP BY n.type, n.status
ORDER BY n.type, n.status;
```

---

## RAG Query — Semantic search on knowledge_chunks

```sql
-- Find the 5 most similar chunks to a query embedding ($1 = embedding vector)
SELECT
  id,
  source_type,
  source_id,
  content,
  metadata,
  embedding <=> $1  AS cosine_distance   -- lower = more similar
FROM knowledge_chunks
ORDER BY embedding <=> $1
LIMIT 5;
```

---

## AI Analytics Queries

---

### Latest model performance (for KPI cards)

```sql
SELECT
  r.run_name,
  r.backbone,
  r.input_size,
  r.finished_at,
  e.accuracy,
  e.precision,
  e.recall,
  e.f1_score,
  e.auc,
  e.test_samples,
  e.confusion_matrix
FROM model_evaluations e
JOIN model_training_runs r ON r.id = e.run_id
WHERE r.status = 'completed'
ORDER BY r.finished_at DESC
LIMIT 1;
```

---

### Model accuracy trend across all runs

```sql
SELECT
  r.id              AS run_id,
  r.run_name,
  r.backbone,
  r.finished_at,
  e.accuracy,
  e.f1_score,
  e.auc
FROM model_evaluations e
JOIN model_training_runs r ON r.id = e.run_id
WHERE r.status = 'completed'
ORDER BY r.finished_at ASC;
```

---

### Training learning curve — per-epoch metrics for a run

```sql
SELECT
  m.phase,
  m.epoch,
  m.loss,
  m.val_loss,
  m.binary_accuracy,
  m.val_binary_accuracy,
  m.precision,
  m.val_precision,
  m.recall,
  m.val_recall,
  m.auc,
  m.val_auc,
  m.epoch_seconds
FROM model_epoch_metrics m
WHERE m.run_id = $1
ORDER BY m.phase, m.epoch;
```

---

### All training runs summary

```sql
SELECT
  r.id,
  r.run_name,
  r.backbone,
  r.input_size,
  r.batch_size,
  r.epochs,
  r.fine_tune_epochs,
  r.augmentation,
  r.train_samples,
  r.val_samples,
  r.test_samples,
  r.status,
  r.started_at,
  r.finished_at,
  ROUND(EXTRACT(EPOCH FROM (r.finished_at - r.started_at)) / 60.0, 1) AS duration_min,
  e.accuracy,
  e.f1_score,
  e.auc
FROM model_training_runs r
LEFT JOIN model_evaluations e ON e.run_id = r.id
ORDER BY r.started_at DESC;
```

---

### CNN vs heuristic confidence comparison — last 7 days

```sql
SELECT
  DATE(ae.detected_at AT TIME ZONE 'Asia/Manila') AS day,
  ROUND(AVG(ae.cnn_confidence)*100, 2)             AS avg_cnn_pct,
  ROUND(AVG(ae.heuristic_confidence)*100, 2)       AS avg_heuristic_pct,
  ROUND(AVG(ae.confidence)*100, 2)                 AS avg_blended_pct,
  COUNT(*) FILTER (WHERE ae.status = 'confirmed')  AS confirmed,
  COUNT(*) FILTER (WHERE ae.status = 'pending')    AS pending,
  COUNT(*) FILTER (WHERE ae.status = 'rejected')   AS rejected
FROM accident_events ae
WHERE ae.detected_at >= NOW() - INTERVAL '7 days'
GROUP BY day
ORDER BY day;
```

---

### False positive rate by camera

```sql
SELECT
  ae.camera_id,
  c.display_name,
  COUNT(*) FILTER (WHERE ae.status = 'confirmed') AS confirmed,
  COUNT(*) FILTER (WHERE ae.status = 'rejected')  AS false_positives,
  COUNT(*) FILTER (WHERE ae.status = 'pending')   AS pending,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE ae.status = 'rejected')
           / NULLIF(COUNT(*), 0), 1
  )                                               AS false_positive_pct
FROM accident_events ae
JOIN cameras c ON c.id = ae.camera_id
WHERE ae.detected_at >= NOW() - INTERVAL '30 days'
GROUP BY ae.camera_id, c.display_name
ORDER BY false_positive_pct DESC NULLS LAST;
```
