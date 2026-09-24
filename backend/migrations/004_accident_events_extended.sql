-- =============================================================================
-- Migration 004: Extend accident_events for broader vehicle & person support
-- Run this in pgAdmin Query Tool against your Visionix database.
-- All statements use IF NOT EXISTS / IF EXISTS so they are safe to re-run.
-- =============================================================================

-- 1. vehicle_types — JSON array of unique class names involved in the event.
--    Examples: '["car","motorcycle"]', '["person","car"]', '["bicycle","truck"]'
ALTER TABLE accident_events
  ADD COLUMN IF NOT EXISTS vehicle_types TEXT;

-- 2. involves_person — quick boolean flag for filtering pedestrian accidents.
--    Derived from vehicle_types, but stored for indexed query performance.
ALTER TABLE accident_events
  ADD COLUMN IF NOT EXISTS involves_person BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. confirmed_threshold — the CNN decision threshold in use when the event
--    was classified (default 0.5). Stored so future threshold changes don't
--    retroactively alter the meaning of historical records.
ALTER TABLE accident_events
  ADD COLUMN IF NOT EXISTS confirmed_threshold FLOAT NOT NULL DEFAULT 0.5;

-- 4. Update vehicle_types for existing rows from the vehicles JSON column.
--    This back-fills the new column so historical records are usable.
UPDATE accident_events
SET vehicle_types = (
  SELECT json_agg(DISTINCT elem->>'class')
  FROM   json_array_elements(vehicles::json) AS elem
)
WHERE vehicle_types IS NULL
  AND vehicles IS NOT NULL
  AND vehicles <> 'null';

-- 5. Back-fill involves_person from the new vehicle_types column.
UPDATE accident_events
SET involves_person = (
  vehicle_types::jsonb @> '"person"'::jsonb
)
WHERE vehicle_types IS NOT NULL;

-- =============================================================================
-- Indexes — add only what query patterns require
-- =============================================================================

-- Filter accidents involving pedestrians.
CREATE INDEX IF NOT EXISTS idx_ae_involves_person
  ON accident_events (involves_person);

-- Common dashboard query: active confirmed accidents involving a person.
CREATE INDEX IF NOT EXISTS idx_ae_status_person
  ON accident_events (status, involves_person);

-- Filter by camera and status together (already used in API endpoints).
CREATE INDEX IF NOT EXISTS idx_ae_camera_status
  ON accident_events (camera_id, status);

-- =============================================================================
-- Full schema reference (current state after all migrations)
-- Copy-paste into pgAdmin ERD or Schema view for documentation purposes.
-- =============================================================================

/*
TABLE: zones
  id          SERIAL PRIMARY KEY
  name        VARCHAR(100) UNIQUE NOT NULL

TABLE: cameras
  id           VARCHAR(16)  PRIMARY KEY
  display_name VARCHAR(100) NOT NULL
  stream_url   VARCHAR(500) NOT NULL
  protocol     VARCHAR(10)  NOT NULL          -- rtsp | http
  zone_id      INTEGER      REFERENCES zones(id)
  status       VARCHAR(20)  NOT NULL DEFAULT 'online'
  lat          FLOAT
  lng          FLOAT
  created_at   TIMESTAMP    NOT NULL DEFAULT now()

TABLE: responders
  id     VARCHAR(16)  PRIMARY KEY
  name   VARCHAR(100) NOT NULL
  role   VARCHAR(50)  NOT NULL
  status VARCHAR(20)  NOT NULL DEFAULT 'available'

TABLE: alerts
  id         VARCHAR(16)  PRIMARY KEY
  severity   VARCHAR(20)  NOT NULL           -- info | warning | critical
  camera_id  VARCHAR(16)  REFERENCES cameras(id)
  message    VARCHAR(300) NOT NULL
  status     VARCHAR(20)  NOT NULL DEFAULT 'active'
  created_at TIMESTAMP    NOT NULL DEFAULT now()

TABLE: incidents
  id           VARCHAR(16)  PRIMARY KEY
  title        VARCHAR(200) NOT NULL
  description  VARCHAR(500)
  severity     VARCHAR(20)  NOT NULL
  camera_id    VARCHAR(16)  REFERENCES cameras(id)
  occurred_at  TIMESTAMP    NOT NULL DEFAULT now()
  response_min FLOAT
  status       VARCHAR(20)  NOT NULL DEFAULT 'open'
  plates       VARCHAR(500)               -- JSON list of plate strings
  clip         VARCHAR(200)
  lat          FLOAT
  lng          FLOAT

TABLE: detection_events
  id           SERIAL       PRIMARY KEY
  camera_id    VARCHAR(16)  REFERENCES cameras(id)
  detected_at  TIMESTAMP    NOT NULL DEFAULT now()
  object_class VARCHAR(50)  NOT NULL   -- person | bicycle | car | motorcycle | bus | truck
  confidence   FLOAT        NOT NULL
  bbox         VARCHAR(100)            -- JSON [x1,y1,x2,y2]
  plate        VARCHAR(50)
  frame_w      INTEGER
  frame_h      INTEGER

TABLE: accident_events
  id                  SERIAL      PRIMARY KEY
  camera_id           VARCHAR(16) REFERENCES cameras(id)
  detected_at         TIMESTAMP   NOT NULL DEFAULT now()
  status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                                  -- pending | confirmed | rejected | escalated
                                  -- cleared | dispatched
  zone_name           VARCHAR(100)
  vehicles            TEXT                   -- JSON list of vehicle dicts
                                             -- [{class, plate, color, bbox, track_id}]
  vehicle_types       TEXT                   -- JSON list of unique class names
                                             -- e.g. '["car","person"]'
  collision_bbox      VARCHAR(100)           -- JSON [x1,y1,x2,y2]
  snapshot_path       VARCHAR(300)
  clip_path           VARCHAR(300)
  confidence          FLOAT       NOT NULL DEFAULT 0.0
  confirmed_threshold FLOAT       NOT NULL DEFAULT 0.5
  involves_person     BOOLEAN     NOT NULL DEFAULT FALSE
  frame_w             INTEGER
  frame_h             INTEGER

TABLE: chat_sessions
  id         SERIAL    PRIMARY KEY
  created_at TIMESTAMP NOT NULL DEFAULT now()
  ended_at   TIMESTAMP

TABLE: chat_messages
  id         SERIAL      PRIMARY KEY
  session_id INTEGER      REFERENCES chat_sessions(id)
  role       VARCHAR(20)  NOT NULL   -- user | agent
  content    TEXT         NOT NULL
  created_at TIMESTAMP    NOT NULL DEFAULT now()
*/
