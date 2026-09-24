# Visionix: Emergency Route Optimization for Improved Accident Response
## Full System Context Document
### Version 1.0 — AI Model Reference

---

## 1. Project Overview

**Visionix** is a real-time, AI-powered emergency response platform designed for urban traffic accident detection and dispatch coordination. The system operates entirely on automated CCTV surveillance — there is **no manual user incident reporting**. All incidents are detected autonomously by an AI pipeline that continuously monitors IP/RTSP camera feeds.

### Core Mission
Reduce emergency response time by automatically detecting accidents, alerting the right personnel, capturing video evidence, and generating optimized dispatch routes — all within seconds of an incident occurring.

### Primary Users
| Role | Platform | Responsibilities |
|---|---|---|
| Surveillance Personnel | Web Dashboard | Monitor live feeds, verify AI detections, escalate incidents |
| Emergency Responders | Mobile App (PWA) | Receive dispatches, navigate to scene, update status |
| Administrators | Web Admin Panel | Manage cameras, users, AI settings, system configuration |

---

## 2. Technology Stack

### Frontend
- **Framework:** React 18+ with TypeScript
- **Styling:** Tailwind CSS v3 with custom dark theme tokens
- **State Management:** Zustand (global/real-time state) + React Query (server state/caching)
- **Routing:** React Router v6
- **HTTP Client:** Axios with interceptors
- **Real-time:** Native WebSocket or Socket.IO client
- **Maps:** Leaflet.js or Mapbox GL JS
- **Charts:** Recharts or Chart.js
- **Video Playback:** Custom HTML5 video player component
- **Mobile:** Progressive Web App (PWA) with responsive Tailwind layout
- **Build Tool:** Vite

### Backend
- **Framework:** FastAPI (Python 3.11+)
- **ORM:** SQLAlchemy 2.x (async)
- **Validation:** Pydantic v2
- **Authentication:** JWT (access + refresh tokens) via python-jose
- **Password Hashing:** bcrypt via passlib
- **Async Server:** Uvicorn + Gunicorn
- **Task Queue:** Celery + Redis (async workers)
- **WebSocket:** FastAPI native WebSocket support
- **DB Migrations:** Alembic
- **API Versioning:** /api/v1/ prefix

### AI / Computer Vision
- **Detection Model:** YOLOv8 (Ultralytics) fine-tuned on accident/collision datasets
- **Video Processing:** OpenCV (cv2) for frame grabbing and manipulation
- **Stream Input:** RTSP / HTTP MJPEG from IP cameras
- **Clip Encoding:** FFmpeg via subprocess or imageio-ffmpeg
- **Model Runtime:** PyTorch (GPU-accelerated if available, CPU fallback)
- **Pre/Post Clip Capture:** In-memory ring buffer (collections.deque) per camera stream

### Databases
- **Primary DB:** PostgreSQL 15+ (all relational data)
- **Cache / Pub-Sub:** Redis 7+ (sessions, real-time event broadcasting, Celery broker)
- **Time-Series:** TimescaleDB extension on PostgreSQL (detection events, telemetry)
- **Media Storage:** MinIO (self-hosted S3-compatible) or AWS S3 (video clips)

### Infrastructure
- **Containerization:** Docker + Docker Compose (dev), Kubernetes (prod optional)
- **Reverse Proxy:** Nginx
- **CI/CD:** GitHub Actions
- **Environment Config:** python-dotenv (backend), Vite env variables (frontend)

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                            │
│   Web Dashboard (React/TS)   Mobile PWA   Admin Panel (React)   │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS + WebSocket
┌───────────────────────────▼─────────────────────────────────────┐
│                     API GATEWAY (Nginx)                         │
│            TLS termination · Rate limiting · Routing            │
└──────┬──────────────────────────────┬────────────────────────────┘
       │                              │
┌──────▼──────────┐          ┌────────▼────────────────────────────┐
│  FastAPI App    │          │         AI Ingestion Service        │
│  /api/v1/*      │          │   RTSP stream reader per camera     │
│  WebSocket /ws  │          │   Frame buffer + YOLO detector      │
└──────┬──────────┘          └────────┬────────────────────────────┘
       │                              │ Detection event
┌──────▼──────────────────────────────▼──────────────────────────┐
│                      Redis (Pub/Sub + Cache)                    │
│              Celery broker · WebSocket event bus                │
└──────┬──────────────────────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────────────────────┐
│                     Celery Workers                              │
│   clip_task · notification_task · route_task · report_task      │
└──────┬──────────────────────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────────────────────┐
│                       DATA LAYER                                │
│   PostgreSQL (primary) · TimescaleDB (events) · MinIO (clips)   │
└─────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

1. **AI pipeline is fully decoupled from the HTTP API.** The detection pipeline runs as a separate process/service and communicates through Redis pub/sub and the Celery task queue. This ensures video processing never blocks API responses.

2. **Ring buffer for pre-incident capture.** Each camera stream maintains a `collections.deque` with a fixed maxlen (e.g., 150 frames at 15fps = 10 seconds). When a detection fires, the buffer already contains the pre-incident footage.

3. **WebSocket for real-time push.** Alerts, status changes, and camera feed updates are pushed to connected clients via WebSocket. There is no polling.

4. **Repository pattern on the backend.** All database access goes through repository classes. Services depend on repository interfaces, never on SQLAlchemy sessions directly.

5. **Role-based access control (RBAC).** Three roles — Admin, Surveillance, Responder — each with different FastAPI dependencies and React route guards.

---

## 4. Complete Folder Structure

```
visionix/
├── README.md
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
├── .gitignore
│
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   ├── vite.config.ts
│   ├── postcss.config.js
│   ├── index.html
│   ├── .env.example
│   │
│   ├── public/
│   │   ├── favicon.ico
│   │   ├── logo.svg
│   │   └── sounds/
│   │       ├── alert-critical.mp3
│   │       ├── alert-warning.mp3
│   │       └── alert-low.mp3
│   │
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── vite-env.d.ts
│       │
│       ├── assets/
│       │   ├── images/
│       │   └── icons/
│       │
│       ├── types/
│       │   ├── index.ts
│       │   ├── auth.types.ts
│       │   ├── incident.types.ts
│       │   ├── camera.types.ts
│       │   ├── responder.types.ts
│       │   ├── alert.types.ts
│       │   ├── route.types.ts
│       │   ├── report.types.ts
│       │   └── api.types.ts
│       │
│       ├── constants/
│       │   ├── routes.ts
│       │   ├── severity.ts
│       │   ├── roles.ts
│       │   └── config.ts
│       │
│       ├── lib/
│       │   ├── axios.ts
│       │   ├── socket.ts
│       │   ├── queryClient.ts
│       │   └── dayjs.ts
│       │
│       ├── api/
│       │   ├── auth.api.ts
│       │   ├── incidents.api.ts
│       │   ├── cameras.api.ts
│       │   ├── responders.api.ts
│       │   ├── alerts.api.ts
│       │   ├── routes.api.ts
│       │   ├── reports.api.ts
│       │   ├── users.api.ts
│       │   └── settings.api.ts
│       │
│       ├── hooks/
│       │   ├── useAuth.ts
│       │   ├── useSocket.ts
│       │   ├── useAlerts.ts
│       │   ├── useIncidents.ts
│       │   ├── useCameras.ts
│       │   ├── useResponders.ts
│       │   ├── useNotifications.ts
│       │   ├── useMapRoutes.ts
│       │   ├── useClipPlayer.ts
│       │   └── usePermissions.ts
│       │
│       ├── store/
│       │   ├── index.ts
│       │   ├── auth.store.ts
│       │   ├── alerts.store.ts
│       │   ├── incidents.store.ts
│       │   ├── cameras.store.ts
│       │   └── notifications.store.ts
│       │
│       ├── utils/
│       │   ├── formatters.ts
│       │   ├── severity.utils.ts
│       │   ├── geo.utils.ts
│       │   └── validators.ts
│       │
│       ├── components/
│       │   ├── ui/
│       │   │   ├── Button.tsx
│       │   │   ├── Badge.tsx
│       │   │   ├── Card.tsx
│       │   │   ├── Modal.tsx
│       │   │   ├── Drawer.tsx
│       │   │   ├── Input.tsx
│       │   │   ├── Select.tsx
│       │   │   ├── Checkbox.tsx
│       │   │   ├── Tooltip.tsx
│       │   │   ├── Spinner.tsx
│       │   │   ├── Skeleton.tsx
│       │   │   ├── Avatar.tsx
│       │   │   ├── Divider.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── layout/
│       │   │   ├── AppShell.tsx
│       │   │   ├── Topbar.tsx
│       │   │   ├── Sidebar.tsx
│       │   │   ├── MobileNav.tsx
│       │   │   └── PageWrapper.tsx
│       │   │
│       │   ├── alerts/
│       │   │   ├── AlertBanner.tsx
│       │   │   ├── AlertCard.tsx
│       │   │   ├── AlertBadge.tsx
│       │   │   └── AlertFeed.tsx
│       │   │
│       │   ├── camera/
│       │   │   ├── CameraFeedCard.tsx
│       │   │   ├── StatusIndicator.tsx
│       │   │   └── FeedOverlay.tsx
│       │   │
│       │   ├── incident/
│       │   │   ├── SeverityTag.tsx
│       │   │   ├── StatusBadge.tsx
│       │   │   ├── IncidentCard.tsx
│       │   │   └── DispatchButton.tsx
│       │   │
│       │   ├── map/
│       │   │   ├── MapContainer.tsx
│       │   │   ├── IncidentMarker.tsx
│       │   │   ├── ResponderMarker.tsx
│       │   │   └── RoutePolyline.tsx
│       │   │
│       │   ├── video/
│       │   │   ├── ClipPlayer.tsx
│       │   │   ├── DetectionHighlight.tsx
│       │   │   ├── PlaybackControls.tsx
│       │   │   └── ClipThumbnail.tsx
│       │   │
│       │   └── charts/
│       │       ├── ResponseTimeChart.tsx
│       │       ├── IncidentHeatmap.tsx
│       │       ├── AccuracyGauge.tsx
│       │       └── TrendLineChart.tsx
│       │
│       ├── pages/
│       │   ├── auth/
│       │   │   ├── LoginPage.tsx
│       │   │   └── ForgotPasswordPage.tsx
│       │   │
│       │   ├── dashboard/
│       │   │   ├── DashboardPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── CCTVGrid.tsx
│       │   │   │   ├── LiveAlertPanel.tsx
│       │   │   │   └── QuickStats.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── incidents/
│       │   │   ├── IncidentListPage.tsx
│       │   │   ├── IncidentDetailPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── IncidentTable.tsx
│       │   │   │   ├── IncidentFilters.tsx
│       │   │   │   ├── VerificationControls.tsx
│       │   │   │   ├── DispatchPanel.tsx
│       │   │   │   └── IncidentInfoPanel.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── map/
│       │   │   ├── MapPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── RoutePanel.tsx
│       │   │   │   ├── RouteCard.tsx
│       │   │   │   ├── TrafficToggle.tsx
│       │   │   │   └── RouteRecalcButton.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── reports/
│       │   │   ├── ReportsPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── MetricCards.tsx
│       │   │   │   ├── DateRangePicker.tsx
│       │   │   │   └── ExportButton.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── notifications/
│       │   │   ├── NotificationCenterPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── AlertHistoryTable.tsx
│       │   │   │   └── NotifFilters.tsx
│       │   │   └── index.ts
│       │   │
│       │   ├── feedback/
│       │   │   ├── FeedbackPage.tsx
│       │   │   ├── components/
│       │   │   │   ├── FeedbackForm.tsx
│       │   │   │   └── RatingStars.tsx
│       │   │   └── index.ts
│       │   │
│       │   └── admin/
│       │       ├── AdminSettingsPage.tsx
│       │       ├── components/
│       │       │   ├── CameraManagement.tsx
│       │       │   ├── UserManagement.tsx
│       │       │   ├── AISettings.tsx
│       │       │   ├── ClipSettings.tsx
│       │       │   └── NotificationSettings.tsx
│       │       └── index.ts
│       │
│       ├── mobile/
│       │   ├── MobileRouter.tsx
│       │   ├── pages/
│       │   │   ├── MobileAlertScreen.tsx
│       │   │   ├── MobileClipScreen.tsx
│       │   │   ├── MobileNavigationScreen.tsx
│       │   │   └── MobileStatusScreen.tsx
│       │   └── components/
│       │       ├── AlertPreviewCard.tsx
│       │       ├── ETADisplay.tsx
│       │       ├── TurnByTurnPanel.tsx
│       │       └── StatusUpdateButtons.tsx
│       │
│       ├── router/
│       │   ├── index.tsx
│       │   ├── ProtectedRoute.tsx
│       │   ├── RoleRoute.tsx
│       │   └── routes.config.ts
│       │
│       └── styles/
│           ├── globals.css
│           └── tailwind-theme.ts
│
├── backend/
│   ├── pyproject.toml
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── alembic.ini
│   ├── .env.example
│   │
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── dependencies.py
│   │   │
│   │   ├── core/
│   │   │   ├── security.py
│   │   │   ├── hashing.py
│   │   │   ├── permissions.py
│   │   │   ├── exceptions.py
│   │   │   ├── middleware.py
│   │   │   └── logging.py
│   │   │
│   │   ├── db/
│   │   │   ├── base.py
│   │   │   ├── session.py
│   │   │   └── init_db.py
│   │   │
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── incident.py
│   │   │   ├── camera.py
│   │   │   ├── alert.py
│   │   │   ├── responder.py
│   │   │   ├── clip.py
│   │   │   ├── route.py
│   │   │   ├── feedback.py
│   │   │   └── notification.py
│   │   │
│   │   ├── schemas/
│   │   │   ├── auth.py
│   │   │   ├── user.py
│   │   │   ├── incident.py
│   │   │   ├── camera.py
│   │   │   ├── alert.py
│   │   │   ├── responder.py
│   │   │   ├── clip.py
│   │   │   ├── route.py
│   │   │   ├── feedback.py
│   │   │   └── notification.py
│   │   │
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── router.py
│   │   │       ├── auth.py
│   │   │       ├── incidents.py
│   │   │       ├── cameras.py
│   │   │       ├── alerts.py
│   │   │       ├── responders.py
│   │   │       ├── clips.py
│   │   │       ├── routes.py
│   │   │       ├── reports.py
│   │   │       ├── feedback.py
│   │   │       ├── notifications.py
│   │   │       ├── users.py
│   │   │       └── settings.py
│   │   │
│   │   ├── services/
│   │   │   ├── auth_service.py
│   │   │   ├── incident_service.py
│   │   │   ├── camera_service.py
│   │   │   ├── alert_service.py
│   │   │   ├── dispatch_service.py
│   │   │   ├── clip_service.py
│   │   │   ├── route_service.py
│   │   │   ├── notification_service.py
│   │   │   ├── report_service.py
│   │   │   ├── feedback_service.py
│   │   │   └── user_service.py
│   │   │
│   │   ├── repositories/
│   │   │   ├── base.py
│   │   │   ├── user_repository.py
│   │   │   ├── incident_repository.py
│   │   │   ├── camera_repository.py
│   │   │   ├── alert_repository.py
│   │   │   ├── clip_repository.py
│   │   │   └── notification_repository.py
│   │   │
│   │   ├── websockets/
│   │   │   ├── manager.py
│   │   │   ├── events.py
│   │   │   └── handlers.py
│   │   │
│   │   └── utils/
│   │       ├── geo.py
│   │       ├── datetime_utils.py
│   │       └── file_utils.py
│   │
│   ├── ai/
│   │   ├── __init__.py
│   │   ├── pipeline/
│   │   │   ├── stream_reader.py
│   │   │   ├── preprocessor.py
│   │   │   ├── detector.py
│   │   │   ├── postprocessor.py
│   │   │   └── pipeline.py
│   │   │
│   │   ├── models/
│   │   │   ├── model_loader.py
│   │   │   ├── model_registry.py
│   │   │   └── weights/
│   │   │
│   │   ├── clip/
│   │   │   ├── buffer.py
│   │   │   ├── extractor.py
│   │   │   └── encoder.py
│   │   │
│   │   └── utils/
│   │       ├── frame_utils.py
│   │       ├── bbox_utils.py
│   │       └── confidence.py
│   │
│   ├── workers/
│   │   ├── celery_app.py
│   │   ├── beat_schedule.py
│   │   ├── tasks/
│   │   │   ├── detection_tasks.py
│   │   │   ├── clip_tasks.py
│   │   │   ├── notification_tasks.py
│   │   │   ├── route_tasks.py
│   │   │   └── report_tasks.py
│   │   └── __init__.py
│   │
│   ├── migrations/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   │
│   └── tests/
│       ├── conftest.py
│       ├── unit/
│       │   ├── services/
│       │   └── ai/
│       └── integration/
│
├── infrastructure/
│   ├── nginx/
│   ├── docker/
│   │   ├── Dockerfile.frontend
│   │   ├── Dockerfile.backend
│   │   └── Dockerfile.worker
│   ├── k8s/
│   └── scripts/
│
└── docs/
    ├── architecture.md
    ├── api-reference.md
    ├── ai-pipeline.md
    └── adr/
```

---

## 5. Database Schema (PostgreSQL)

### users
```sql
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       VARCHAR(255) UNIQUE NOT NULL,
  username    VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role        VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'surveillance', 'responder')),
  full_name   VARCHAR(255),
  phone       VARCHAR(30),
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### cameras
```sql
CREATE TABLE cameras (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  stream_url  TEXT NOT NULL,           -- RTSP / HTTP stream URL
  location    VARCHAR(500) NOT NULL,   -- Human-readable address
  latitude    DECIMAL(10, 8),
  longitude   DECIMAL(11, 8),
  status      VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error')),
  zone        VARCHAR(100),            -- District / area grouping
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### incidents
```sql
CREATE TABLE incidents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  camera_id       UUID REFERENCES cameras(id),
  detected_at     TIMESTAMPTZ NOT NULL,
  severity        VARCHAR(50) NOT NULL CHECK (severity IN ('critical', 'warning', 'low')),
  status          VARCHAR(50) DEFAULT 'pending'
                    CHECK (status IN ('pending', 'confirmed', 'false_positive', 'escalated', 'dispatched', 'resolved')),
  confidence      DECIMAL(5, 4),       -- AI confidence score 0.0000 – 1.0000
  location        VARCHAR(500),
  latitude        DECIMAL(10, 8),
  longitude       DECIMAL(11, 8),
  description     TEXT,
  verified_by     UUID REFERENCES users(id),
  verified_at     TIMESTAMPTZ,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### clips
```sql
CREATE TABLE clips (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id   UUID REFERENCES incidents(id) ON DELETE CASCADE,
  storage_path  TEXT NOT NULL,         -- MinIO / S3 key
  storage_url   TEXT,                  -- Presigned or CDN URL
  duration_secs INTEGER,
  pre_secs      INTEGER DEFAULT 5,     -- Seconds captured before detection
  post_secs     INTEGER DEFAULT 5,     -- Seconds captured after detection
  detection_ts  DECIMAL(10, 3),        -- Timestamp within clip of detection moment
  file_size_bytes BIGINT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### alerts
```sql
CREATE TABLE alerts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id   UUID REFERENCES incidents(id) ON DELETE CASCADE,
  type          VARCHAR(50) NOT NULL,   -- 'accident_detected', 'dispatch', 'status_update'
  severity      VARCHAR(50),
  title         VARCHAR(255),
  body          TEXT,
  is_read       BOOLEAN DEFAULT FALSE,
  target_role   VARCHAR(50),            -- NULL = broadcast to all
  target_user   UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### responders
```sql
CREATE TABLE responders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID UNIQUE REFERENCES users(id),
  vehicle_id    VARCHAR(100),
  unit_name     VARCHAR(100),
  current_lat   DECIMAL(10, 8),
  current_lng   DECIMAL(11, 8),
  status        VARCHAR(50) DEFAULT 'available'
                  CHECK (status IN ('available', 'en_route', 'on_scene', 'unavailable')),
  last_location_at TIMESTAMPTZ,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### dispatches
```sql
CREATE TABLE dispatches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id     UUID REFERENCES incidents(id),
  responder_id    UUID REFERENCES responders(id),
  dispatched_at   TIMESTAMPTZ DEFAULT NOW(),
  eta_seconds     INTEGER,
  arrived_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  status          VARCHAR(50) DEFAULT 'dispatched'
                    CHECK (status IN ('dispatched', 'en_route', 'arrived', 'completed', 'cancelled')),
  notes           TEXT
);
```

### routes
```sql
CREATE TABLE routes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_id     UUID REFERENCES dispatches(id),
  type            VARCHAR(50) DEFAULT 'primary' CHECK (type IN ('primary', 'alternative')),
  polyline        TEXT,                 -- Encoded polyline string
  distance_meters INTEGER,
  duration_seconds INTEGER,
  traffic_aware   BOOLEAN DEFAULT TRUE,
  calculated_at   TIMESTAMPTZ DEFAULT NOW()
);
```

### feedback
```sql
CREATE TABLE feedback (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id   UUID REFERENCES incidents(id),
  submitted_by  UUID REFERENCES users(id),
  rating        INTEGER CHECK (rating BETWEEN 1 AND 5),
  response_adequate BOOLEAN,
  ai_accurate   BOOLEAN,
  route_helpful BOOLEAN,
  comments      TEXT,
  submitted_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### notifications (push/SMS log)
```sql
CREATE TABLE notifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id      UUID REFERENCES alerts(id),
  target_user   UUID REFERENCES users(id),
  channel       VARCHAR(50) CHECK (channel IN ('push', 'sms', 'websocket', 'email')),
  delivered     BOOLEAN DEFAULT FALSE,
  delivered_at  TIMESTAMPTZ,
  error         TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 6. API Endpoints (v1)

### Authentication — /api/v1/auth
| Method | Path | Description | Auth Required |
|---|---|---|---|
| POST | /login | Username/email + password login, returns JWT pair | No |
| POST | /refresh | Refresh access token using refresh token | Refresh token |
| POST | /logout | Invalidate refresh token | Yes |
| POST | /forgot-password | Send password reset email | No |
| POST | /reset-password | Reset password with token | No |

### Incidents — /api/v1/incidents
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | / | List all incidents (filterable by date, severity, status) | All |
| GET | /{id} | Get single incident with clip and dispatch info | All |
| PATCH | /{id}/verify | Confirm, mark false positive, or escalate | Surveillance, Admin |
| GET | /{id}/clip | Get clip metadata and presigned URL | All |
| POST | /{id}/dispatch | Dispatch a responder to incident | Surveillance, Admin |
| PATCH | /{id}/resolve | Mark incident as resolved | Surveillance, Admin |

### Cameras — /api/v1/cameras
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | / | List all cameras with status | All |
| POST | / | Add a new camera | Admin |
| GET | /{id} | Get camera details | All |
| PATCH | /{id} | Update camera (URL, location, zone) | Admin |
| DELETE | /{id} | Remove camera | Admin |
| GET | /{id}/feed | Get live RTSP stream proxy URL | Surveillance, Admin |

### Alerts — /api/v1/alerts
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | / | Alert history (filterable) | All |
| PATCH | /{id}/read | Mark alert as read | All |
| PATCH | /read-all | Mark all as read | All |

### Responders — /api/v1/responders
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | / | List all responders with status + position | Surveillance, Admin |
| GET | /{id} | Get responder detail | Surveillance, Admin |
| PATCH | /{id}/status | Update responder status (en_route, arrived, completed) | Responder, Admin |
| PATCH | /{id}/location | Update GPS location | Responder |

### Routes — /api/v1/routes
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | /dispatch/{dispatch_id} | Get routes for a dispatch | All |
| POST | /calculate | Calculate route (origin → destination) | Surveillance, Admin |
| POST | /recalculate/{dispatch_id} | Force route recalculation | Surveillance, Admin |

### Reports — /api/v1/reports
| Method | Path | Description | Roles |
|---|---|---|---|
| GET | /summary | Overall metrics (response time, accuracy, totals) | All |
| GET | /incidents | Incident breakdown by time period | All |
| GET | /heatmap | Geo-clustered incident data for heatmap | All |
| GET | /export | Download CSV/PDF report | Admin |

### Users — /api/v1/users (Admin only)
| Method | Path | Description |
|---|---|---|
| GET | / | List all users |
| POST | / | Create user |
| PATCH | /{id} | Update user (role, status) |
| DELETE | /{id} | Deactivate user |

### Settings — /api/v1/settings (Admin only)
| Method | Path | Description |
|---|---|---|
| GET | /ai | Get AI detection config |
| PATCH | /ai | Update confidence threshold, sensitivity |
| GET | /clips | Get clip duration settings |
| PATCH | /clips | Update pre/post capture seconds |
| GET | /notifications | Get notification channel settings |
| PATCH | /notifications | Update push/SMS/sound toggles |

### Feedback — /api/v1/feedback
| Method | Path | Description | Roles |
|---|---|---|---|
| POST | / | Submit post-incident feedback | All |
| GET | /incident/{id} | Get feedback for incident | Admin |

---

## 7. WebSocket Events

**Endpoint:** `ws://host/ws?token=<JWT>`

All events follow this envelope:
```json
{
  "event": "event_name",
  "payload": {},
  "timestamp": "2025-04-11T10:00:00Z"
}
```

### Server → Client Events (Push)
| Event | Payload | Description |
|---|---|---|
| `incident.detected` | incident object + severity | New AI detection fired |
| `incident.verified` | incident_id + new_status | Surveillance verified/rejected |
| `incident.dispatched` | incident_id + responder_id + eta | Responder dispatched |
| `incident.resolved` | incident_id | Incident closed |
| `camera.status_changed` | camera_id + status | Camera went offline/online |
| `responder.location_updated` | responder_id + lat + lng | GPS position update |
| `responder.status_changed` | responder_id + status | En route / arrived / completed |
| `alert.new` | alert object | New alert pushed to user |
| `route.recalculated` | dispatch_id + routes[] | New route available |

### Client → Server Events
| Event | Payload | Description |
|---|---|---|
| `join_room` | room: string | Subscribe to a camera zone room |
| `leave_room` | room: string | Unsubscribe from room |
| `ping` | — | Keepalive heartbeat |

---

## 8. AI Detection Pipeline

### Flow
```
Camera (RTSP) → StreamReader → FrameBuffer (ring deque)
                                        ↓
                              Preprocessor (resize, normalize)
                                        ↓
                              YOLOv8 Detector (inference)
                                        ↓
                              Postprocessor (NMS, confidence filter)
                                        ↓ (if confidence > threshold)
                              AccidentEvent published to Redis
                                        ↓
                    ┌───────────────────┴────────────────────┐
                    │                                        │
              ClipTask                              IncidentCreateTask
         (extract buffer,                        (create DB record,
          encode video,                           create alert,
          upload to MinIO)                        push WebSocket event)
```

### Key Components

**`stream_reader.py`** — Opens an OpenCV `VideoCapture` on the RTSP URL. Continuously reads frames in a thread. Puts each frame into the camera's `FrameBuffer`. Handles reconnection on stream drop.

**`buffer.py`** — `collections.deque(maxlen=N)` where N = `pre_seconds * fps`. Automatically discards oldest frames as new ones arrive. On detection trigger, the buffer is snapshot (frozen) for clip extraction.

**`detector.py`** — Loads YOLOv8 model via Ultralytics. Runs `model.predict(frame)` on every Nth frame (configurable frame skip to save CPU/GPU). Returns bounding boxes, class labels, confidence scores.

**`postprocessor.py`** — Filters detections to accident-related classes only. Applies configurable confidence threshold (default 0.75). Applies temporal smoothing: requires N consecutive positive frames before firing an event (avoids single-frame false positives).

**`pipeline.py`** — Orchestrates the above. One pipeline instance per active camera. Manages thread lifecycle. Publishes `AccidentDetectedEvent` to Redis channel when detection is confirmed.

### Clip Extraction
- Pre-incident: last `pre_secs` seconds from buffer (already captured)
- Post-incident: continues collecting frames for `post_secs` seconds after detection
- All frames assembled → FFmpeg encodes to H.264 MP4
- Uploaded to MinIO/S3, path stored in `clips` table
- `detection_ts` field stores the timestamp within the clip where the accident occurs (for frontend highlight)

### Configurable AI Settings (via Admin Panel)
| Setting | Default | Description |
|---|---|---|
| `confidence_threshold` | 0.75 | Minimum YOLO confidence to fire event |
| `frame_skip` | 3 | Run inference every N frames |
| `consecutive_frames` | 3 | Required consecutive positives to confirm |
| `pre_capture_secs` | 5 | Ring buffer size in seconds |
| `post_capture_secs` | 5 | Post-detection recording seconds |

---

## 9. Frontend Pages & Components

### 9.1 Authentication Pages
**`LoginPage.tsx`**
- Fields: email/username, password, role selector (Admin / Surveillance / Responder)
- "Forgot password" link → `ForgotPasswordPage.tsx`
- On submit: POST /api/v1/auth/login → store JWT in auth.store.ts → redirect based on role
- Dark theme, Visionix logo centered, red accent submit button

**`ForgotPasswordPage.tsx`**
- Email input + submit
- POST /api/v1/auth/forgot-password

### 9.2 Main Dashboard (Surveillance)
**`DashboardPage.tsx`** — Layout: Topbar + Sidebar + main content area

**`Topbar.tsx`** — Logo, live clock/date, notification bell (badge count), user avatar + dropdown

**`Sidebar.tsx`** — Navigation links: Dashboard, Live Monitoring, Incidents, Map View, Reports, Settings. Active state highlighted in red accent.

**`CCTVGrid.tsx`** — CSS grid of `CameraFeedCard` components. Grid auto-adjusts 2–4 columns. Each card shows: camera name, location, live feed (via HLS/MJPEG), status indicator (green=normal, orange=suspicious, red=accident).

**`LiveAlertPanel.tsx`** — Right panel or bottom strip. Real-time `AlertFeed` component. New alerts animate in. Color-coded by severity. Click → incident detail.

**`QuickStats.tsx`** — Top row: Active cameras, Incidents today, Responders on duty, Avg response time.

### 9.3 Incident Details Page
**`IncidentDetailPage.tsx`** — Two-column layout: video left, info right.

**`ClipPlayer.tsx`** — HTML5 video element. Custom controls: play/pause, seek bar, speed toggle (0.5x, 1x, 2x), fullscreen. `DetectionHighlight.tsx` overlays a timestamp marker on the seek bar at `detection_ts`.

**`IncidentInfoPanel.tsx`** — Location, timestamp, camera name, AI confidence score (with colored bar), severity badge.

**`VerificationControls.tsx`** — Three buttons: "Confirm Incident" (green), "False Positive" (gray), "Escalate" (orange). PATCH /api/v1/incidents/{id}/verify.

**`DispatchPanel.tsx`** — Shows assigned responder + ETA if dispatched. "Dispatch Responder" button opens responder selection modal. "Reassign" button available if already dispatched.

### 9.4 Map & Route Optimization Page
**`MapPage.tsx`** — Full-screen map with side panel.

**`MapContainer.tsx`** — Leaflet/Mapbox map. Layers: incident markers (`IncidentMarker`), responder position markers (`ResponderMarker`), route polylines (`RoutePolyline`).

**`RoutePanel.tsx`** — Lists primary route and up to 2 alternatives. Each `RouteCard` shows: distance, ETA, traffic delay. Primary route highlighted in red, alternatives in orange/yellow.

**`TrafficToggle.tsx`** — Toggle traffic heatmap layer on/off.

**`RouteRecalcButton.tsx`** — POST /api/v1/routes/recalculate/{dispatch_id}.

### 9.5 Incident Management Page
**`IncidentListPage.tsx`** — Full data table.

**`IncidentTable.tsx`** — Columns: ID, timestamp, camera, location, severity, status, confidence, actions. Sortable columns. Paginated (server-side).

**`IncidentFilters.tsx`** — Date range picker, severity multi-select, status multi-select. Filters reflected in URL query params.

Row actions: "View Details" (→ detail page), "Download Clip" (presigned URL), "Mark Resolved".

### 9.6 Responder Mobile Interface (PWA)
**`MobileAlertScreen.tsx`** — Full-screen incoming alert. Incident summary, `ClipThumbnail` preview, "Accept & Navigate" button. Alert sound plays on mount.

**`MobileClipScreen.tsx`** — Full-screen clip player (portrait optimized). Back button.

**`MobileNavigationScreen.tsx`** — Map view with route drawn. `ETADisplay` (large, high-contrast). `TurnByTurnPanel` at bottom with current instruction + next turn.

**`StatusUpdateButtons.tsx`** — Large, thumb-friendly buttons: "En Route", "Arrived", "Completed". PATCH /api/v1/responders/{id}/status.

### 9.7 Reports & Analytics Page
**`ReportsPage.tsx`** — Tab or section layout: Overview, Trends, Heatmap.

**`MetricCards.tsx`** — Cards: Avg response time, Total incidents (period), Detection accuracy %, False positive rate %.

**`ResponseTimeChart.tsx`** — Line chart of response time over time.

**`IncidentHeatmap.tsx`** — Leaflet/Mapbox heatmap layer of incident lat/lng clusters.

**`AccuracyGauge.tsx`** — Radial gauge showing AI accuracy %.

**`TrendLineChart.tsx`** — Bar/line combo: incidents per day/week.

**`DateRangePicker.tsx`** — Preset ranges (Today, 7d, 30d, Custom).

### 9.8 Feedback System
**`FeedbackPage.tsx`** — Post-incident feedback form, accessible from incident detail or responder mobile app.

**`FeedbackForm.tsx`** — `RatingStars`, checkboxes (response adequate?, AI accurate?, route helpful?), optional text comments. POST /api/v1/feedback.

### 9.9 Admin Settings Panel
**`AdminSettingsPage.tsx`** — Tabbed settings interface.

**`CameraManagement.tsx`** — Table of cameras. Add camera form (name, RTSP URL, location, lat/lng, zone). Edit/delete actions.

**`AISettings.tsx`** — Sliders/inputs for confidence threshold, frame skip, consecutive frames required. Live preview of impact.

**`ClipSettings.tsx`** — Number inputs for pre/post capture seconds.

**`NotificationSettings.tsx`** — Toggles for sound alerts, push notifications, SMS. Volume slider for sounds.

**`UserManagement.tsx`** — Table of users. Invite user form. Role dropdown. Activate/deactivate toggle.

### 9.10 Notification Center
**`NotificationCenterPage.tsx`** — Full-page alert history.

**`AlertHistoryTable.tsx`** — Columns: timestamp, type, severity, description, read status. Filterable.

**`NotifFilters.tsx`** — Date, severity, read/unread toggle.

---

## 10. State Management

### Zustand Stores

**`auth.store.ts`**
```typescript
interface AuthState {
  user: User | null
  accessToken: string | null
  role: 'admin' | 'surveillance' | 'responder' | null
  login: (credentials) => Promise<void>
  logout: () => void
  refreshToken: () => Promise<void>
}
```

**`alerts.store.ts`**
```typescript
interface AlertsState {
  alerts: Alert[]
  unreadCount: number
  addAlert: (alert: Alert) => void
  markRead: (id: string) => void
  markAllRead: () => void
}
```

**`incidents.store.ts`**
```typescript
interface IncidentsState {
  activeIncidents: Incident[]
  addIncident: (incident: Incident) => void
  updateIncident: (id: string, patch: Partial<Incident>) => void
}
```

**`cameras.store.ts`**
```typescript
interface CamerasState {
  cameras: Camera[]
  updateCameraStatus: (id: string, status: CameraStatus) => void
}
```

---

## 11. Design System & Theme

### Color Palette
| Token | Hex | Usage |
|---|---|---|
| `bg-primary` | #0D0F14 | Main background (dark) |
| `bg-secondary` | #161A22 | Cards, panels |
| `bg-tertiary` | #1E2430 | Sidebar, elevated surfaces |
| `accent-red` | #EF4444 | Critical alerts, active states, CTAs |
| `accent-orange` | #F97316 | Warning alerts |
| `accent-yellow` | #EAB308 | Low severity alerts |
| `accent-green` | #22C55E | Normal status, success |
| `text-primary` | #F1F5F9 | Primary text |
| `text-secondary` | #94A3B8 | Muted labels |
| `border` | #2D3748 | Card and panel borders |

### Severity Color Mapping
```typescript
// constants/severity.ts
export const SEVERITY_CONFIG = {
  critical: { color: '#EF4444', bg: '#7F1D1D', label: 'Critical', sound: 'alert-critical' },
  warning:  { color: '#F97316', bg: '#7C2D12', label: 'Warning',  sound: 'alert-warning'  },
  low:      { color: '#EAB308', bg: '#713F12', label: 'Low',      sound: 'alert-low'      },
} as const
```

### Typography
- Font: Inter (or system-ui fallback)
- Base size: 14px (compact data-dense UI)
- Headings: 600 weight
- Monospace (IDs, timestamps): JetBrains Mono

### Component Conventions
- All buttons use `rounded-md`, transition on hover
- Cards use `bg-secondary border border-border rounded-lg`
- Alert severity always shown as a colored left border + matching badge
- Loading states always use `Skeleton` component (no raw spinners in data tables)
- All modals use `Modal.tsx` which handles focus trap and ESC to close

---

## 12. Environment Variables

### Frontend (.env)
```
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000/ws
VITE_MAPBOX_TOKEN=pk.xxx
VITE_ENVIRONMENT=development
```

### Backend (.env)
```
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/resq
REDIS_URL=redis://localhost:6379/0
SECRET_KEY=your-jwt-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=resq-clips
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2
AI_MODEL_PATH=ai/models/weights/yolov8n-accident.pt
AI_CONFIDENCE_THRESHOLD=0.75
CLIP_PRE_SECONDS=5
CLIP_POST_SECONDS=5
```

---

## 13. Docker Compose (Development)

```yaml
version: '3.9'
services:
  postgres:
    image: timescale/timescaledb:latest-pg15
    environment:
      POSTGRES_DB: resq
      POSTGRES_USER: resq
      POSTGRES_PASSWORD: resq
    ports: ["5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  minio:
    image: minio/minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports: ["9000:9000", "9001:9001"]
    volumes: [minio_data:/data]

  backend:
    build: { context: ./backend, dockerfile: ../infrastructure/docker/Dockerfile.backend }
    ports: ["8000:8000"]
    depends_on: [postgres, redis, minio]
    env_file: ./backend/.env
    volumes: [./backend:/app]

  worker:
    build: { context: ./backend, dockerfile: ../infrastructure/docker/Dockerfile.worker }
    command: celery -A workers.celery_app worker --loglevel=info
    depends_on: [redis, postgres]
    env_file: ./backend/.env

  frontend:
    build: { context: ./frontend, dockerfile: ../infrastructure/docker/Dockerfile.frontend }
    ports: ["5173:5173"]
    volumes: [./frontend:/app, /app/node_modules]

volumes:
  postgres_data:
  minio_data:
```

---

## 14. Key Developer Workflows

### Starting development
```bash
# From project root
docker-compose up postgres redis minio -d   # Start infra
cd backend && uvicorn app.main:app --reload  # Start API
cd backend && celery -A workers.celery_app worker --loglevel=info  # Start workers
cd frontend && npm run dev                   # Start frontend
```

### Running migrations
```bash
cd backend
alembic revision --autogenerate -m "description"
alembic upgrade head
```

### Running tests
```bash
cd backend
pytest tests/ -v --asyncio-mode=auto
```

---

## 15. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Alert delivery latency | < 2 seconds from detection to WebSocket push |
| CCTV stream support | Up to 32 simultaneous camera streams |
| Clip generation time | < 15 seconds after detection |
| API response time (P95) | < 200ms for read endpoints |
| Uptime | 99.9% (monitoring dashboard must always be accessible) |
| Mobile load time | < 3 seconds on 4G (responder app critical path) |
| Concurrent WebSocket connections | 500+ (broadcast capable) |
| Data retention | Clips stored 90 days, incident records indefinitely |

---

## 16. Security Considerations

- All API routes (except /auth/login and /auth/forgot-password) require valid JWT
- Role checks enforced at FastAPI dependency level, not just frontend guards
- Refresh tokens stored server-side in Redis (revocable)
- CORS restricted to known frontend origins
- RTSP credentials never exposed to frontend — proxied through backend
- Presigned MinIO URLs expire in 1 hour
- Admin routes additionally check role === 'admin' at the dependency level
- All SQL queries use parameterized statements via SQLAlchemy (no raw SQL with user input)
- Rate limiting on auth endpoints (max 10 requests/minute per IP)

---

*End of Visionix Full System Context — Version 1.0*
*Generated for AI model reference. Stack: React + TypeScript + Tailwind (frontend), FastAPI + Python (backend), YOLOv8 (AI), PostgreSQL + Redis + MinIO (data).*