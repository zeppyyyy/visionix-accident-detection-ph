# CLAUDE.md — Visionix Project Context
 
## What is Visionix?
 
**Visionix: An AI-Powered CCTV-Based Accident Detection and Emergency Route Optimization System for Improved Incident Response**
 
Visionix is a real-time emergency response platform that automatically detects road accidents from CCTV feeds using AI (YOLOv8), generates instant alerts, captures short video clips (5–10 seconds before and after the incident), and dispatches the nearest available responder via an optimized route. There is **no manual user reporting** — everything is fully automated through CCTV and AI detection.
 
---
 
## Tech Stack
 
### Frontend
- **Framework:** React 18 + TypeScript
- **Styling:** Tailwind CSS v3
- **Icons:** Material UI Icons (`@mui/icons-material`)
- **Routing:** React Router v6 (`createBrowserRouter` + `RouterProvider` + `<Outlet />`)
- **State:** Zustand (global/real-time) + React Query (server/cache)
- **HTTP:** Axios with interceptors
- **Real-time:** WebSocket (native or Socket.IO client)
- **Maps:** Leaflet.js or Mapbox GL JS
- **Charts:** Recharts or Chart.js
- **Build:** Vite
### Backend
- **Framework:** FastAPI (Python 3.11+)
- **ORM:** SQLAlchemy 2.x (async)
- **Validation:** Pydantic v2
- **Auth:** JWT via python-jose (access + refresh tokens)
- **Password hashing:** bcrypt via passlib
- **Server:** Uvicorn + Gunicorn
- **Task queue:** Celery + Redis
- **Migrations:** Alembic
- **API versioning:** `/api/v1/` prefix
### AI / Computer Vision
- **Model:** YOLOv8 (Ultralytics) fine-tuned on accident datasets
- **Video processing:** OpenCV (cv2)
- **Stream input:** RTSP / HTTP MJPEG from IP cameras
- **Clip encoding:** FFmpeg
- **Runtime:** PyTorch (GPU if available, CPU fallback)
- **Pre-incident capture:** `collections.deque` ring buffer per camera stream
### Databases & Storage
- **Primary DB:** PostgreSQL 15+
- **Cache / Pub-Sub:** Redis 7+
- **Time-series:** TimescaleDB extension on PostgreSQL
- **Media storage:** MinIO (self-hosted S3) or AWS S3
---
 
## Project Structure
 
```
visionix/
├── frontend/
│   └── src/
│       ├── main.tsx                  # Entry — RouterProvider
│       ├── router/
│       │   └── index.tsx             # All route definitions
│       ├── components/
│       │   └── layout/
│       │       ├── AppShell.tsx      # Persistent layout wrapper with <Outlet />
│       │       ├── Sidebar.tsx       # Fixed left navigation
│       │       ├── TopBar.tsx        # Fixed top header (search, notif, theme, user)
│       │       └── Searchbar.tsx     # Reusable search input (accepts className prop)
│       ├── pages/
│       │   ├── auth/
│       │   │   └── LoginPage.tsx
│       │   ├── dashboard/
│       │   │   └── DashboardPage.tsx
│       │   ├── monitoring/
│       │   │   └── MonitoringPage.tsx
│       │   ├── map/
│       │   │   └── MapPage.tsx
│       │   ├── reports/
│       │   │   └── ReportsPage.tsx
│       │   ├── agent/
│       │   │   └── AgentPage.tsx
│       │   └── about/
│       │       └── AboutPage.tsx
│       ├── types/
│       ├── constants/
│       ├── api/
│       ├── hooks/
│       ├── store/
│       └── utils/
└── backend/
    ├── app/
    │   ├── main.py
    │   ├── config.py
    │   ├── core/
    │   ├── db/
    │   ├── models/
    │   ├── schemas/
    │   ├── api/v1/
    │   ├── services/
    │   ├── repositories/
    │   ├── websockets/
    │   └── utils/
    ├── ai/
    │   ├── pipeline/
    │   ├── models/
    │   ├── clip/
    │   └── utils/
    ├── workers/
    └── migrations/
```
 
---
 
## Routing Architecture
 
Routes are defined in `src/router/index.tsx` using `createBrowserRouter`.
 
`AppShell` is the **persistent parent layout** — it mounts once and never re-renders on navigation. Only the `<Outlet />` inside it swaps when routes change.
 
`LoginPage` is **outside** `AppShell` — it renders as a full blank screen with no sidebar or header.
 
```tsx
// router/index.tsx structure
{
  path: '/',
  element: <AppShell />,          // Sidebar + TopBar + Outlet — never re-renders
  children: [
    { index: true,        element: <DashboardPage />  },
    { path: 'dashboard',  element: <DashboardPage />  },
    { path: 'monitoring', element: <MonitoringPage /> },
    { path: 'map',        element: <MapPage />        },
    { path: 'reports',    element: <ReportsPage />    },
    { path: 'agent',      element: <AgentPage />      },
    { path: 'about',      element: <AboutPage />      },
  ]
},
{ path: '/login', element: <LoginPage /> }
```
 
---
 
## Layout Architecture
 
### AppShell
- `fixed inset-0 overflow-hidden` root — prevents page-level scroll
- `Sidebar` is `fixed` — completely unaffected by any scroll
- `TopBar` is `fixed` — stays pinned to top, content scrolls behind it
- `<Outlet />` is wrapped in `overflow-y-auto` — **only this scrolls**
- `pt-20` on the content wrapper offsets the fixed TopBar height
### Sidebar
- Fixed, `top-4 left-4 bottom-4` — floating with margins on all sides
- `bg-[#2B2B2B]`, `rounded-xl`, `w-16`
- Logo at top (white circle, `/logo.png` from `public/`)
- `white/10` divider between logo and nav
- `mt-4` gap between logo/divider and nav items
- Core nav items: Dashboard, Live Monitoring, Maps, Reports & Analytics, Agent
- Bottom nav items (pushed down by `flex-1` spacer): About, Logout
- Nav button states:
  - **Default:** `bg-white/5 text-white` (outlined icon)
  - **Hover:** `bg-white text-black` (outlined icon)
  - **Active:** `bg-[#008080] text-white` (filled icon)
- Logout icon is always `#ef4444` (red)
- Active nav determined by `useState('dashboard')` in `Sidebar.tsx`
- `ml-20` on main content = sidebar width (64px) + left gap (16px)
### TopBar
- `fixed`, `left: 5.25rem`, `right: 1rem`, `top: 1rem`
- `width: calc(100% - 5.5rem)` — stretches between sidebar and right edge
- Contains left to right: Searchbar → Add Device button → spacer → Notifications → Theme toggle → User profile
- Notification and profile dropdowns close on outside click via `useEffect` + `mousedown`
---
 
## Navigation Items
 
### Core (top group)
| ID | Label | Icon (outline / filled) | Route |
|---|---|---|---|
| dashboard | Dashboard | `GridViewOutlined` / `GridView` | /dashboard |
| monitoring | Live Monitoring | `VideocamOutlined` / `Videocam` | /monitoring |
| map | Maps | `MapOutlined` / `Map` | /map |
| reports | Reports & Analytics | `AnalyticsOutlined` / `Analytics` | /reports |
| agent | Agent | `SmartToyOutlined` / `SmartToy` | /agent |
 
### Bottom group
| ID | Label | Icon (outline / filled) | Route |
|---|---|---|---|
| about | About | `InfoOutlined` / `Info` | /about |
| logout | Logout | `LogoutOutlined` / `Logout` | /logout |
 
---
 
## User Roles
 
| Role | Platform | Access |
|---|---|---|
| Admin | Web | All pages including Settings, User Management |
| Surveillance | Web | Dashboard, Monitoring, Map, Reports, Notifications, Feedback |
| Responder | Mobile PWA | Alert screen, Clip viewer, Navigation, Status update |
 
---
 
## Color Palette & Design Tokens
 
| Token | Value | Usage |
|---|---|---|
| Primary background | `#1a1a1a` | App background |
| Surface | `#2B2B2B` | Cards, sidebar, panels |
| Accent teal | `#008080` | Active nav, buttons, CTAs |
| Alert critical | `#ef4444` | Critical incidents, logout icon |
| Alert warning | `#f97316` | Warning severity |
| Alert low | `#eab308` | Low severity |
| Success / online | `#22c55e` | Active status, system online |
| Text primary | `#ffffff` | Main text on dark surfaces |
| Text muted | `rgba(255,255,255,0.4)` | Labels, subtitles on dark |
| Border subtle | `rgba(255,255,255,0.1)` | Dividers on dark surfaces |
 
---
 
## Key Design Rules
 
- **Dark theme** throughout — `#1a1a1a` background, `#2B2B2B` surfaces
- **Rounded cards** — all cards and panels use `rounded-xl`
- **Severity is always color-coded** — red critical, orange warning, yellow low, green normal
- **Filled vs outlined icons** — outlined when inactive, filled when active (MUI icon pairs)
- **MUI icon sizing** — always use `style={{ fontSize: N }}`, never Tailwind `w-` / `h-` on MUI icons
- **No page-level scroll** — only the `<Outlet />` wrapper scrolls
- **Minimal clicks** — critical actions (confirm, dispatch, verify) must be reachable in ≤ 2 clicks
- **Real-time first** — alerts, camera statuses, and responder positions update via WebSocket push, never polling
---
 
## Zone / Area System
 
- Zones are user-created (e.g. "Purok 1", "Barangay 5", "Zone A")
- Each zone has a `name` and a `color` tag (hex)
- Cameras are assigned to zones via `zone_id` foreign key
- Zones can be created inline from the Add Camera modal without leaving the form
- Zones cannot be deleted if cameras are still assigned to them
### Zone DB table
```sql
CREATE TABLE zones (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(100) UNIQUE NOT NULL,
  color      VARCHAR(7) NOT NULL DEFAULT '#E24B4A',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```
 
---
 
## Camera / Device System
 
### What is needed to add a camera
1. **Camera name** — unique ID (e.g. CAM-005)
2. **Stream URL** — RTSP/RTMP/HTTP MJPEG (e.g. `rtsp://admin:pass@192.168.1.10:554/stream1`)
3. **Location** — street address / intersection
4. **Latitude + Longitude** — decimal degrees (WGS84)
5. **Zone** — existing or newly created inline
6. **Username / Password** — camera auth credentials
7. **FPS** — default 15
8. **Resolution** — default 1280×720
### Stream URL format
```
rtsp://[username]:[password]@[camera_ip]:[port]/[stream_path]
```
 
### Brand stream paths
| Brand | Path |
|---|---|
| Hikvision | `/Streaming/Channels/101` |
| Dahua | `/cam/realmonitor?channel=1&subtype=0` |
| Reolink | `/h264Preview_01_main` |
| Generic | `/stream1` |
 
### Add Camera modal — 3-step wizard
1. **Identity** — name, zone, brand selector (auto-fills stream path), credentials
2. **Stream** — URL builder (protocol + IP + port + path), connection test, FPS/resolution
3. **Location** — address, lat/lng (with "pick on map" helper), review summary before saving
---
 
## AI Detection Pipeline
 
```
Camera (RTSP)
  → StreamReader (OpenCV VideoCapture, per-camera thread)
  → FrameBuffer (collections.deque ring buffer — stores last N seconds)
  → Preprocessor (resize, normalize)
  → YOLOv8 Detector (inference every Nth frame)
  → Postprocessor (NMS, confidence filter, temporal smoothing)
  → [if confidence > threshold for N consecutive frames]
  → AccidentEvent → Redis pub/sub
  → Celery tasks:
      ├── ClipTask (extract buffer + post frames → FFmpeg → MinIO)
      └── IncidentTask (create DB record → WebSocket broadcast → push alerts)
```
 
### AI configurable settings
| Setting | Default |
|---|---|
| `confidence_threshold` | 0.75 |
| `frame_skip` | 3 |
| `consecutive_frames` | 3 |
| `pre_capture_secs` | 5 |
| `post_capture_secs` | 5 |
 
---
 
## WebSocket Events
 
### Server → Client
| Event | When |
|---|---|
| `incident.detected` | New AI detection fired |
| `incident.verified` | Surveillance confirmed / rejected |
| `incident.dispatched` | Responder dispatched |
| `incident.resolved` | Incident closed |
| `camera.status_changed` | Camera went online / offline |
| `responder.location_updated` | GPS position update |
| `alert.new` | New alert pushed |
 
---
 
## Dashboard Cards (10 total)
 
| # | Card | Type |
|---|---|---|
| 1 | Active Accidents | Metric — red |
| 2 | Resolved Cases | Metric — green |
| 3 | Cameras Online | Metric — blue |
| 4 | Detection Accuracy | Metric — purple |
| 5 | CCTV Preview | Live grid — 2×2 |
| 6 | Responders on Duty | Live list with status badges |
| 7 | Average Response Time | Metric + breakdown gauge |
| 8 | Pending Verification | Action list — confirm / false positive |
| 9 | Live Alert Feed | Real-time scrolling alert list |
| 10 | System Health | Status list — pipeline, DB, cameras, WS |
 
---
 
## Environment Variables
 
### Frontend `.env`
```
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000/ws
VITE_MAPBOX_TOKEN=pk.xxx
VITE_ENVIRONMENT=development
```
 
### Backend `.env`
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
AI_MODEL_PATH=ai/models/weights/yolov8n-accident.pt
AI_CONFIDENCE_THRESHOLD=0.75
CLIP_PRE_SECONDS=5
CLIP_POST_SECONDS=5
```
 
---
 
## Conventions & Rules for Claude
 
### When writing frontend code
- Always use **TypeScript** — no `.js` or `.jsx` files
- Always use **Tailwind CSS** for styling — no inline style except for MUI icon `fontSize` and positional values like `left`, `right`, `top` that need `rem` precision
- MUI icons **must** use `style={{ fontSize: N }}` for sizing — never `className="w-6 h-6"`
- Use **named exports** for components (`export const Foo`) and a **default export** at the bottom
- Pages return **only their own body content** — no Sidebar, no TopBar, no wrapper layout
- All pages live in `src/pages/[pagename]/[PageName]Page.tsx`
- All shared components live in `src/components/`
- Layout components live in `src/components/layout/`
### When writing backend code
- Follow **layered architecture**: `api/` → `services/` → `repositories/` → `models/`
- All DB access goes through repository classes — never raw sessions in services
- All endpoints are versioned under `/api/v1/`
- Use **async** SQLAlchemy sessions throughout
- Pydantic schemas are separate from SQLAlchemy models
### General
- When asked to change one thing, **provide only the changed lines** unless asked for the full file
- When creating new pages, follow the existing placeholder pattern (colored left border, title, subtitle, skeleton content)
- Never add Sidebar or TopBar inside a page component — they live exclusively in `AppShell`
- `LoginPage` is the only page outside `AppShell` — it has no sidebar or header
---
 
## Research Title
 
**"Visionix: An AI-Powered CCTV-Based Accident Detection and Emergency Route Optimization System for Improved Incident Response"**
 
---
 
*CLAUDE.md — Visionix v1.0 | Stack: React + TypeScript + Tailwind · FastAPI · YOLOv8 · PostgreSQL · Redis · MinIO*