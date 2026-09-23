# Apple-principled structural redesign — Reports, Alerts, Incident Clips

## Context

Three existing, working pages — `pages/reports/ReportsPage.tsx`, `pages/alerts/AlertsPage.tsx`,
`pages/clips/ClipsPage.tsx` — get a structural visual/interaction redesign applying Apple's
design principles (clarity, hierarchy, restraint, depth, purposeful motion), per user request.

This project's own operating instructions (`CLAUDE.md`, `.claude/skills/visionix/SKILL.md`)
state Apple design references are "quality principles only" and "the current Visionix visual
design is authoritative." Confirmed with the user directly: **the color palette stays exactly
as-is** (teal `#008080` primary/interactive accent, existing semantic severity colors). This is
a structural and hierarchy rework, not a reskin.

Grounded in `CURRENT_UI_PATTERN_AUDIT.md` (existing design tokens, "must not change" list) and
`EXISTING_PROJECT_INTEGRATION_MATRIX.md` (KEEP/EXTEND philosophy) already in this repo.

## Goals

- Apply real Apple interaction patterns where the content genuinely fits them (Approach C,
  approved): Alerts gets a master-detail split view, Clips gets a day-grouped Photos-app-style
  grid, Reports keeps its dense dashboard grid but gains real visual hierarchy.
- Introduce a small set of shared, reusable UI primitives — none exist today
  (`CURRENT_UI_PATTERN_AUDIT.md` confirmed this gap) — used consistently across all three pages.
- Apply Apple's color-restraint principle: audit each page for teal used decoratively rather
  than for interaction/status/active-state, and tone that down to neutral. The palette itself
  does not change.

## Non-goals / constraints

- **No color palette changes.** Teal `#008080` stays the primary accent; existing severity
  colors (red/orange/amber/green) stay as-is. Confirmed explicitly with the user.
- **No backend/API changes.** This is presentation-layer only — existing hooks
  (`useReportsData`, the Alerts page's `fetchConfirmedAccidents`/`fetchPendingAccidents`/
  `fetchAccidents`, `useClipsData`) and their data shapes are untouched.
- **No other pages touched** (Dashboard, Monitoring, Agent, Profile, About, Map stay as they
  are) — this spec covers exactly the three named pages.
- **Must not break `AccidentDisplay.tsx`'s existing consumers.** `ClipViewer`, `STATUS_LABEL`,
  `vehicleTitle`, `timeAgo`, `fmtAbsolute`, `matchesSearch`, `VehicleChips` are shared between
  `AlertsPage` and `ClipsPage` today — the new `StatusBadge`/`Sheet` primitives should fold into
  or replace pieces of this module without breaking either consumer.
- **Mobile/narrow-viewport behavior must survive.** The existing responsive floating
  sidebar/topbar layout and bottom-nav breakpoint convention (documented in
  `CURRENT_UI_PATTERN_AUDIT.md`) stay as they are; new components must work within them, not
  replace them.

## Shared foundation — new primitives

New shared location: `frontend/src/components/ui/` (does not exist yet — this rework creates it,
matching the directory name `docs/CONTEXT.md` originally described but was never actually built,
per the earlier audit).

### `Card`
```
frontend/src/components/ui/Card.tsx
```
Base container: `bg-white rounded-2xl border border-gray-100 shadow-sm`. Optional `padded`
(default true) and `className` passthrough. Replaces the varied ad hoc container styling
currently duplicated across dashboard/reports/alerts components (e.g. `DashCard.tsx`,
`KpiCard.tsx`, inline `bg-white rounded-xl` in several places) — existing per-page card
components should compose `Card` rather than being deleted; this is additive, not a rip-out of
every existing component in one pass.

### `SectionHeader`
```
frontend/src/components/ui/SectionHeader.tsx
```
Apple "large title" pattern: `<h2>` at a larger, bold weight, optional `trailing` slot for an
action/control (e.g. a button, a count badge). Used for page titles and major in-page section
breaks (Clips' date groups, Reports' "Trends"/"Diagnostics"/"Incident Log" groupings).

### `SegmentedControl`
```
frontend/src/components/ui/SegmentedControl.tsx
```
Props: `options: { value: string; label: string }[]`, `value`, `onChange`. Pill-shaped
container, sliding selected-segment background (CSS transform transition, not a hard swap).
Replaces: Alerts' tab-button row (`alerts`/`pending`/`history`), Reports' time-range button row
(`7D`/`30D`/`90D` in `ReportsHeader.tsx`).

### `Sheet`
```
frontend/src/components/ui/Sheet.tsx
```
Bottom-sheet overlay: slides up from the bottom (CSS transform + transition, matching the
existing `card-enter`-style animation approach already in `index.css` rather than introducing a
new animation library), rounded top corners, small drag-handle indicator bar, backdrop click and
Escape both close it (matching `ClipViewer`'s existing keyboard handling). Replaces the centered
`fixed inset-0 ... flex items-center justify-center` modal pattern used by `ClipViewer` today.

### `StatusBadge`
```
frontend/src/components/ui/StatusBadge.tsx
```
Props: `status: string` (looked up against the existing `STATUS_LABEL` map in
`AccidentDisplay.tsx`), consistent sizing. `AccidentDisplay.tsx`'s inline badge JSX (currently
duplicated inline in `ClipViewer`, and separately in `HistoryRow`-equivalent spots) gets
refactored to use this component instead of repeating the `<span className="text-[10px]
font-semibold px-2 py-0.5 rounded-full border capitalize ...">` markup.

## Color & typography principles (no new tokens)

- **Restraint audit**: each of the three pages gets a pass identifying teal used purely
  decoratively (e.g. background tints with no interactive/status meaning) vs. teal used for
  actual interactive/active-state/brand-accent purposes. Decorative-only uses get toned to
  neutral gray; interactive/status uses keep teal exactly as today.
- **No font-family change.** System-ui stays (already renders as SF Pro on Apple devices, a
  clean neutral sans elsewhere — matches `CURRENT_UI_PATTERN_AUDIT.md`'s finding that no custom
  font is declared today, and there's no reason to add one now). Hierarchy comes from a
  consistent 2-level heading scale via `SectionHeader` (large-title) + existing body/label sizes
  below it — not a new typeface.
- **Motion**: reuse the existing `card-enter` + `anim-delay-N` stagger-fade system already in
  `index.css` — apply it to the new section/card structure rather than introducing new animation
  primitives. `Sheet`'s slide-up transition follows the same "subtle, quick, purposeful" feel.

## Page designs

### Alerts & Review (`pages/alerts/AlertsPage.tsx`) — master-detail

- Desktop/wide viewport: two-column layout. Left column narrows to a list of `Card`-based rows
  (replacing today's dense table rows) using `SegmentedControl` for the Alerts/Pending/History
  switch, `StatusBadge` for status. Right column is a **persistent detail panel** — selecting a
  row shows its video, vehicle info, and review actions (confirm/reject/escalate, reusing
  existing `reviewAccident` call and `VehicleChips`) there, always visible, no modal. All three
  tabs (Alerts/Pending/History) share this one master-detail layout — row selection behaves the
  same way in every tab; there is no separate modal path for any of them.
- Narrow/mobile viewport: single column. Selecting a row navigates to a detail view (the same
  panel content, full-width) with a back control — cannot show both columns on a phone, matches
  the existing mobile-breakpoint convention.
- **`ClipViewer` stops being its own modal.** Its video+info content (the video element, status/
  vehicle info, `VehicleChips`) gets extracted into a container-agnostic piece used by two
  different wrappers: the Alerts detail panel (inline, no overlay chrome) and the Clips page's
  `Sheet` (slide-up overlay chrome). `HistoryRow`'s current standalone `ClipViewer` modal usage
  is removed — its content now renders in the shared detail panel like the other two tabs.
- Existing polling (`CONFIRMED_POLL_MS`/`PENDING_POLL_MS`/`HISTORY_POLL_MS`) and filter/search
  logic (`FilterBar`, `matchesSearch`) stay as-is — this changes presentation, not data-fetching
  or filtering behavior.

### Incident Clips (`pages/clips/ClipsPage.tsx`) — day-grouped grid

- `ClipCard` grid gains `SectionHeader` date groupings — "Today," "Yesterday," then absolute
  dates for older entries — computed client-side from `acc.detected_at`, sticky as the user
  scrolls (matches Photos.app's grouped-by-day pattern).
- Existing status filter (`STATUS_OPTIONS`) becomes a `SegmentedControl` in place of the current
  button row; search bar styling stays as today's input (no Apple-specific search-bar pattern
  needed here — it already matches the rest of the app).
- Clicking a `ClipCard` opens the `Sheet` primitive with the same extracted video+info content
  described in the Alerts section above — `Sheet` is this content's overlay wrapper on the Clips
  page, the detail panel is its wrapper on the Alerts page. No duplicated video-player markup.
- `useClipsData`'s polling, `loadMore`, and filtering logic are untouched.

### Reports & Analytics (`pages/reports/ReportsPage.tsx`) — same grid, real hierarchy

- Grid arrangement (`grid grid-cols-12 gap-3` rows) stays — this is genuinely dashboard work,
  density is the point, and even Apple's own data-dense tools (Xcode, Console) don't collapse to
  single-column feeds.
- Every existing panel component (`KpiStrip`, `DetectionMetricsPanel`, `TrendChart`,
  `SeverityDonut`, `ZoneBarChart`, `ResponseDistChart`, `CameraTable`, `IncidentLog`) gets
  wrapped in/composes `Card` instead of its current ad hoc container styling.
- `ReportsHeader`'s time-range picker becomes `SegmentedControl`.
- New `SectionHeader`s introduce explicit grouping: "Overview" (KPI strip + detection metrics),
  "Trends" (trend chart + severity donut), "Diagnostics" (zone bar + response dist + camera
  table), "Incident Log" — turning today's undifferentiated run of panels into named sections.
- Chart internals (hand-rolled SVG per the earlier audit — no chart library installed) are
  unchanged; only their containers and surrounding hierarchy change.

## Rollout order

1. Build the 5 primitives in `components/ui/` — independently testable in isolation before any
   page adopts them.
2. Apply to Incident Clips first (smallest page, built this session, lowest risk).
3. Apply to Alerts & Review (biggest interaction change — master-detail — do this once the
   primitives are proven on Clips).
4. Apply to Reports & Analytics (lowest structural risk — mostly wrapping existing charts).

## Testing

- No backend/data-layer changes, so existing manual verification patterns apply (this repo has
  no frontend test runner yet, per `SPRINT_BACKLOG.md`'s tracked gap — not introduced by this
  spec).
- Per-primitive: build each in isolation, confirm it renders correctly with representative props
  before wiring into a page.
- Per-page: `npx tsc --noEmit` clean (matching this session's established verification bar —
  zero *new* errors, the 15 pre-existing unrelated errors are out of scope here), then a real
  `vite build` to confirm the production bundle compiles, then manual check against the running
  dev server with real data (this repo has real Postgres data available for all three pages).
- Regression check: confirm `AccidentDisplay.tsx`'s existing exports still work correctly for
  both `AlertsPage` and `ClipsPage` after `StatusBadge`/`Sheet` are folded in.

## Open questions / risks

- Master-detail's mobile fallback (single column, back-navigation) needs its own explicit
  interaction check during implementation — it's the most novel navigation pattern introduced
  here.
- Confirm no other call site references `ClipViewer` as a standalone modal besides `HistoryRow`
  (a quick grep during implementation) before removing that usage.
