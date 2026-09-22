# Current UI Pattern Audit

Audited 2026-09-22 via direct code inspection of `frontend/src` (not from docs/CONTEXT.md, which describes an aspirational structure that diverges significantly from the real code — divergences are called out explicitly below).

## Paths inspected
- `frontend/src/main.tsx`, `frontend/src/router/index.tsx` (the live entry point/router)
- `frontend/src/components/layout/{AppShell,Sidebar,TopBar,Searchbar}.tsx`
- `frontend/src/components/{AccidentAlert,CameraFeed}.tsx`, `components/detection/*`, `components/modals/AddDeviceModal.tsx`
- `frontend/src/contexts/{DeviceContext,DetectionContext}.tsx`
- `frontend/src/pages/{dashboard,monitoring,agent,reports,about,profile,alerts,pending,map,auth}/**`
- `frontend/src/api/*.ts`
- `frontend/tailwind.config.js`, `frontend/src/index.css`
- `frontend/package.json`

Dead/orphaned code found (excluded from "current patterns" below but noted for cleanup): `src/App.tsx` + `src/router/AppRouter.tsx` (unreferenced, superseded by `router/index.tsx`); `src/pages/map/MapPage.tsx` and `src/pages/pending/PendingPage.tsx` (fully built, but no route reaches either).

## App shell / navigation
- `AppShell.tsx`: `DeviceProvider` > `DetectionProvider` > flex layout — `Sidebar` + `<main>` (`TopBar` + `<Outlet/>`), with a globally-mounted `AddDeviceModal` and `AccidentAlert` toast.
- `Sidebar.tsx`: dual-mode. Desktop = fixed icon rail, floating (`top-2 left-2 bottom-2`), `w-16 bg-[#2B2B2B] rounded-xl`, teal `#008080` active-state highlight. Mobile (`lg:hidden`) = bottom nav bar, `fixed bottom-0 h-14`. Nav items: Dashboard, Monitoring, Reports, Alerts (core) + About, Logout (bottom). Badge counts sourced from `DetectionContext`.
- `TopBar.tsx`: floating pill header (`bg-white rounded-xl shadow-sm`, `top-4 left-[5.25rem]`) — `Searchbar`, "Add Device" button (teal, `rounded-full`), notification bell (dropdown always empty — no real data wired), dark/light toggle (inert — local `useState` only, not wired to any theme), profile menu.
- Routed pages: Dashboard, Monitoring, Agent (chat), Reports, About, Profile, Alerts, `/login` standalone. `Map` and `PendingPage` exist as built components but are **not reachable** — no route.

## Design tokens
- **primary:** `tailwind.config.js` declares MUI-default `primary:#1976d2`, but the de-facto brand color used throughout the hand-built components is **teal `#008080`/`#00b3b3`** (Sidebar active state, TopBar CTA, dashboard `.metric-card-bg`, map markers). `#1976d2` only actually appears on the MUI-based Login page. This is a real inconsistency — flagged, not silently "fixed."
- **background/surface:** page background `#f5f5f5` (`index.css`); cards are `bg-white` with `shadow-sm`/`shadow-lg`.
- **text/muted:** no custom tokens defined; browser/MUI defaults used throughout.
- **critical/warning/success:** MUI defaults in `tailwind.config.js` — `error:#f44336`, `warning:#ff9800`, `success:#4caf50`, `info:#2196f3`.
- **border:** no token; ad hoc `border-gray-200` used for secondary buttons/dividers.
- **radius:** skews large/pill — `rounded-xl` / `rounded-2xl` / `rounded-full` dominate; plain Tailwind `rounded`/`rounded-md` is not used.
- **shadow:** `shadow-sm` (default card), `shadow-lg` (elevated/floating panels).
- **Dark mode:** Tailwind `darkMode` strategy is **not configured**, no `dark:` classes anywhere. The TopBar's dark/light toggle is inert UI only — dark mode does not actually exist despite docs/CONTEXT.md claiming "custom dark theme tokens."

## Typography
No custom `font-family` declared anywhere (tailwind config or CSS) — falls back to MUI/browser defaults (effectively Roboto via MUI). No documented type scale; sizes are ad hoc Tailwind utility classes per component.

## Spacing/responsive behavior
"Floating panel" layout convention, not edge-to-edge: sidebar and topbar are inset from the viewport edge (`top-2/left-2/bottom-2`, `top-4 left-[5.25rem]`) rather than flush. Breakpoint convention is Tailwind `lg:` — below it, sidebar collapses into a bottom nav bar and several pages (Monitoring, Map) swap to drawer/sheet patterns. Standard Tailwind spacing scale (`px-4`, `gap-2.5`, `p-3`) used elsewhere; a hand-rolled `.card-enter` + `.anim-delay-0..5` stagger-fade-in animation system is applied broadly (dashboard, reports cards).

## Reusable components
| Component | Path | Reuse for |
|---|---|---|
| `AppShell` | `components/layout/AppShell.tsx` | Root layout for any new authenticated page (incl. remote-view screen) |
| `Sidebar` / `TopBar` | `components/layout/{Sidebar,TopBar}.tsx` | Nav entry point for new features (e.g. a "Remote View" nav item) |
| `CameraFeed` | `components/CameraFeed.tsx` | Base pattern for any new live-video surface (extend, don't replace, for KVS WebRTC view) |
| `DetectionOverlay` / `DetectionPanel` | `components/detection/*` | Overlaying AI detection/candidate state on a video frame — reuse for KVS-fed remote view too |
| `AccidentAlert` | `components/AccidentAlert.tsx` | Toast pattern to reuse for new realtime alert types (remote responder alerts) |
| `AddDeviceModal` | `components/modals/AddDeviceModal.tsx` | Only existing real modal pattern — reuse its structure (not MUI Dialog) for any new modal (e.g. remote-session request) |
| MUI `Button`/`Card`/`CircularProgress`/`Divider` | used only in `pages/auth/*` | Do not expand MUI usage elsewhere — it's isolated to auth; rest of app is bespoke Tailwind |
| Per-page `DashCard`/`KpiCard`/`MetricCard` | `pages/dashboard/components/*`, `pages/reports/components/*` | Card-shell pattern to copy (not import — these are page-scoped, not shared) for any new metric/status tile |

**Gap:** there is no shared `components/ui/` kit (Button, Badge, Modal, Input, Select, Spinner, Skeleton, etc.). Every page hand-rolls its own primitives. New Visionix UI elements should follow the *visual* conventions above (teal accent, pill radius, `card-enter` animation, `bg-white`/`shadow-sm` cards) rather than introducing a competing design system.

## Existing page patterns
| Page | Pattern | New feature mapping |
|---|---|---|
| `MonitoringPage` (camera grid + `CameraDetailView`) | Grid of live MJPEG feed cards, click-through to detail view with detection overlay | **Remote live view (KVS WebRTC)**: add as a new mode/tab on `CameraDetailView`, reusing its layout, `DetectionOverlay`, and status-indicator conventions — not a separate page |
| `AlertsPage` (1048 lines, list/table) | Filterable table + severity badges + status | **Candidate/verified status, remote responder alert state**: extend existing severity-badge/status-column conventions with new states (`new/acknowledged/responding/resolved` per FR-RALERT-010) |
| `DashboardPage` (KPI cards + charts + grid) | `card-enter` staggered cards, `MetricCard` | **KVS/S3 media status tiles** (FR-WEB-010): add as new `MetricCard` instances, same visual pattern |
| `AccidentAlert` toast + `DetectionContext` WS reconnect logic | In-app toast, 5s auto-reconnect on WS drop | **Cloud/network degraded state**: extend this exact toast/reconnect pattern for KVS/S3/AWS-egress health rather than inventing a new banner system |
| `pages/map/MapPage.tsx` (built, unrouted) | Leaflet map + route sheet | Once routed, reuse for dispatch/route display — no new map component needed |

## Necessary new elements
| Element | Why | Existing pattern to follow |
|---|---|---|
| Remote live view | off-site CCTV (FR-REMOTE-*) | Extend `CameraDetailView` / `CameraFeed` card layout and `DetectionOverlay`; keep teal accent + pill radius conventions |
| Candidate/verified status | AI workflow (FR-AI-006/007, FR-INC-*) | Extend `AlertsPage` severity-badge column pattern |
| KVS state | remote media (FR-KVS-*) | New status pill using the same style as camera `StatusIndicator` (green/orange/red) already used in `CameraFeed` |
| S3 state | evidence archive (FR-S3-*) | New badge/row in incident detail, same visual treatment as existing clip-thumbnail/status elements |
| Cloud/network degraded | reliability (FR-NET-010, FR-KVS-009) | Reuse `DetectionContext`'s WS-reconnect toast pattern (`AccidentAlert.tsx`) |

## Must not change
- The teal `#008080` accent as the de-facto brand color (even though it's not formalized as the Tailwind `primary` token — don't "fix" this by silently swapping to `#1976d2` app-wide; that's a cosmetic decision for the UI/UX designer to make deliberately, not an incidental side-effect of Visionix work).
- The floating pill sidebar/topbar layout and `card-enter` animation system.
- Existing routed page set and their internal layouts (Dashboard, Monitoring, Reports, Alerts, Agent, Profile, About).
- MJPEG-based `CameraFeed`/monitoring grid as the **local** LAN viewing path — Visionix's KVS WebRTC path is additive for *remote* viewing only (FR-REMOTE-002, FR-KVS-009), not a replacement for local monitoring.
