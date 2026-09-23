# Apple-Principled Structural Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the Reports & Analytics, Alerts & Review, and Incident Clips pages to apply Apple's design principles (clarity, hierarchy, restraint, purposeful motion) via 5 new shared UI primitives, a master-detail Alerts layout, and a day-grouped Clips grid — without changing the existing teal color palette or any backend/data-layer code.

**Architecture:** Five small, independently-testable primitives (`Card`, `SectionHeader`, `SegmentedControl`, `Sheet`, `StatusBadge`) go into a new `frontend/src/components/ui/` directory. `AccidentDisplay.tsx`'s video+info modal content is extracted into a container-agnostic `AccidentDetailContent` component, consumed by both `Sheet` (Clips) and a new persistent detail panel (Alerts). Each page then adopts the primitives in place of its ad hoc styling, one page at a time, in dependency order.

**Tech Stack:** React 19 + TypeScript, Tailwind CSS v3 (utility classes only, no new dependencies), `@mui/icons-material` for icons (already in use throughout).

**Spec:** `docs/superpowers/specs/2026-09-23-apple-ui-redesign-design.md`

## Global Constraints

- **No color palette changes.** Teal `#008080` stays the primary accent; existing severity colors (red/orange/amber/green) stay exactly as they are today.
- **No backend/API changes.** `useReportsData`, `fetchConfirmedAccidents`/`fetchPendingAccidents`/`fetchAccidents`, `useClipsData` and their data shapes are untouched.
- **No other pages touched.** Only `ReportsPage.tsx`, `AlertsPage.tsx`, `ClipsPage.tsx` and their direct children.
- **No new npm dependencies.** Everything is built with Tailwind utilities and the existing `card-enter`/`anim-delay-N` animation system already in `frontend/src/index.css`.
- **No frontend test runner exists yet** (tracked separately in `SPRINT_BACKLOG.md`) — every task's "Verify" step uses `npx tsc --noEmit` (zero *new* errors — 15 pre-existing unrelated errors are out of scope) plus a manual check against the running dev server with real data, matching this project's established verification pattern.

---

## Task 1: `Card` primitive

**Files:**
- Create: `frontend/src/components/ui/Card.tsx`

**Interfaces:**
- Produces: `Card` component — `{ children: ReactNode; padded?: boolean; className?: string }`, default export and named export.

- [ ] **Step 1: Write the component**

```tsx
// frontend/src/components/ui/Card.tsx
import type { CSSProperties, ReactNode } from 'react'

interface CardProps {
  children:  ReactNode
  padded?:   boolean
  className?: string
  style?:    CSSProperties
}

export const Card = ({ children, padded = true, className = '', style }: CardProps) => (
  <div
    className={`bg-white rounded-2xl border border-gray-100 shadow-sm ${
      padded ? 'p-4' : ''
    } ${className}`}
    style={style}
  >
    {children}
  </div>
)

export default Card
```

`style` is included from the start (not added later) because two Reports panels (Task 14) use a dynamic inline `borderTop` accent color that can't be expressed as a static Tailwind class — `Card` needs to forward it.

- [ ] **Step 2: Verify it compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "components/ui/Card"`
Expected: no output (no errors referencing this file).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/Card.tsx
git commit -m "feat(ui): add Card primitive"
```

---

## Task 2: `SectionHeader` primitive

**Files:**
- Create: `frontend/src/components/ui/SectionHeader.tsx`

**Interfaces:**
- Produces: `SectionHeader` component — `{ title: string; subtitle?: string; trailing?: ReactNode; className?: string }`.

- [ ] **Step 1: Write the component**

```tsx
// frontend/src/components/ui/SectionHeader.tsx
import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title:      string
  subtitle?:  string
  trailing?:  ReactNode
  className?: string
}

export const SectionHeader = ({ title, subtitle, trailing, className = '' }: SectionHeaderProps) => (
  <div className={`flex items-center justify-between gap-4 ${className}`}>
    <div className="min-w-0">
      <h2 className="text-xl font-bold text-gray-900 leading-tight truncate">{title}</h2>
      {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
    </div>
    {trailing && <div className="shrink-0">{trailing}</div>}
  </div>
)

export default SectionHeader
```

- [ ] **Step 2: Verify it compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "components/ui/SectionHeader"`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/SectionHeader.tsx
git commit -m "feat(ui): add SectionHeader primitive"
```

---

## Task 3: `SegmentedControl` primitive

**Files:**
- Create: `frontend/src/components/ui/SegmentedControl.tsx`

**Interfaces:**
- Produces: `SegmentedControl<T extends string>` component — `{ options: { value: T; label: string; badge?: number }[]; value: T; onChange: (v: T) => void; className?: string }`.
- Consumes: nothing from earlier tasks.

- [ ] **Step 1: Write the component**

```tsx
// frontend/src/components/ui/SegmentedControl.tsx
interface SegmentedOption<T extends string> {
  value: T
  label: string
  badge?: number
}

interface SegmentedControlProps<T extends string> {
  options:   SegmentedOption<T>[]
  value:     T
  onChange:  (v: T) => void
  className?: string
}

export function SegmentedControl<T extends string>({
  options, value, onChange, className = '',
}: SegmentedControlProps<T>) {
  return (
    <div className={`inline-flex items-center bg-gray-100 rounded-xl p-1 gap-0.5 ${className}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold
            transition-all duration-150 ${
            value === opt.value
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {opt.label}
          {opt.badge !== undefined && opt.badge > 0 && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
              value === opt.value ? 'bg-[#008080] text-white' : 'bg-gray-300 text-gray-700'
            }`}>
              {opt.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export default SegmentedControl
```

Note: the "sliding background" from the spec is achieved here via each button's own `bg-white shadow-sm` on the active segment against the `bg-gray-100` track, with a `transition-all` on state change — this reads as a slide/fade without needing an absolutely-positioned indicator element, which would require measuring button widths. If a literal sliding indicator is wanted later, that's a follow-up, not a blocker for this task.

- [ ] **Step 2: Verify it compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "components/ui/SegmentedControl"`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/SegmentedControl.tsx
git commit -m "feat(ui): add SegmentedControl primitive"
```

---

## Task 4: `StatusBadge` primitive + refactor `AccidentDisplay.tsx` to use it

**Files:**
- Create: `frontend/src/components/ui/StatusBadge.tsx`
- Modify: `frontend/src/components/detection/AccidentDisplay.tsx` (current `STATUS_LABEL` export stays; badge JSX inside `ClipViewer` and elsewhere consumes the new component in later tasks — this task only adds the primitive and re-exports the status map shape it expects)

**Interfaces:**
- Consumes: none directly, but is designed to accept the same `status: string` values already used against `STATUS_LABEL` in `frontend/src/components/detection/AccidentDisplay.tsx` (`'confirmed' | 'dispatched' | 'escalated' | 'pending' | 'cleared' | 'rejected'`).
- Produces: `StatusBadge` component — `{ status: string; className?: string }`.

- [ ] **Step 1: Write the component**

```tsx
// frontend/src/components/ui/StatusBadge.tsx
import { STATUS_LABEL } from '../detection/AccidentDisplay'

interface StatusBadgeProps {
  status:     string
  className?: string
}

export const StatusBadge = ({ status, className = '' }: StatusBadgeProps) => {
  const sty = STATUS_LABEL[status] ?? STATUS_LABEL.pending
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${sty.cls} ${className}`}>
      {sty.label}
    </span>
  )
}

export default StatusBadge
```

This imports `STATUS_LABEL` from `AccidentDisplay.tsx` rather than duplicating the color map — single source of truth stays in `AccidentDisplay.tsx` (it's the module every page's data already flows through), `StatusBadge` is just the rendering primitive.

- [ ] **Step 2: Verify it compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "components/ui/StatusBadge"`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/StatusBadge.tsx
git commit -m "feat(ui): add StatusBadge primitive, sourced from AccidentDisplay's STATUS_LABEL"
```

---

## Task 5: `Sheet` primitive

**Files:**
- Create: `frontend/src/components/ui/Sheet.tsx`

**Interfaces:**
- Produces: `Sheet` component — `{ open: boolean; onClose: () => void; children: ReactNode }`. Renders `children` inside the sheet body when `open`; renders nothing when closed (no need for a separate mount-control prop — matches how `ClipViewer` is used today, conditionally rendered by the caller).

- [ ] **Step 1: Write the component**

```tsx
// frontend/src/components/ui/Sheet.tsx
import { useEffect } from 'react'
import type { ReactNode } from 'react'

interface SheetProps {
  open:    boolean
  onClose: () => void
  children: ReactNode
}

export const Sheet = ({ open, onClose, children }: SheetProps) => {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl sm:mb-0 mb-0 bg-white rounded-t-2xl sm:rounded-2xl
          shadow-2xl overflow-hidden max-h-[90vh] flex flex-col card-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle — visual affordance only, no touch-drag gesture (click backdrop or Escape to close) */}
        <div className="sm:hidden flex justify-center pt-2 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-gray-300" />
        </div>
        <div className="overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  )
}

export default Sheet
```

This follows `ClipViewer`'s existing keyboard-handling pattern (`Escape` closes, backdrop click closes, content click doesn't propagate) exactly, and reuses the existing `card-enter` animation class from `index.css` rather than introducing new transition CSS — matches the spec's motion principle.

- [ ] **Step 2: Verify it compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "components/ui/Sheet"`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ui/Sheet.tsx
git commit -m "feat(ui): add Sheet primitive"
```

---

## Task 6: Extract `AccidentDetailContent` from `ClipViewer`; remove `ClipViewer`

**Files:**
- Modify: `frontend/src/components/detection/AccidentDisplay.tsx`

**Interfaces:**
- Consumes: `StatusBadge` from Task 4 (`frontend/src/components/ui/StatusBadge.tsx`).
- Produces: `AccidentDetailContent` component — `{ acc: StoredAccident }` (no `onClose` — that's the wrapper's job now, not the content's). This is what Task 9 (Clips → `Sheet`) and Task 12 (Alerts → detail panel) both consume. `ClipViewer` export is removed — grep confirms `HistoryRow` (`AlertsPage.tsx`) is its only remaining call site (per the spec's flagged risk), and Task 12 removes that usage.

- [ ] **Step 1: Read the current file to get exact current content and line numbers**

Run: `cat frontend/src/components/detection/AccidentDisplay.tsx` (or open it in the editor) — confirm the `ClipViewer` export still matches what's described below before editing; if it has drifted, adapt the replacement to match the real current content rather than applying this diff blindly.

- [ ] **Step 2: Replace the `ClipViewer` export with `AccidentDetailContent`**

Find this block (the current `ClipViewer` export, video + info body, everything from `export const ClipViewer = (...)` to its closing `}`):

```tsx
export const ClipViewer = ({ acc, onClose }: { acc: StoredAccident; onClose: () => void }) => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const sty = STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#111] rounded-2xl overflow-hidden shadow-2xl w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Video */}
        <div className="relative aspect-video bg-black">
          <button
            type="button"
            title="Close"
            onClick={onClose}
            className="absolute top-3 right-3 z-10 w-8 h-8 bg-black/60 rounded-full
              flex items-center justify-center text-white/70 hover:text-white
              hover:bg-black/80 transition-colors"
          >
            <CloseOutlined style={{ fontSize: 16 }} />
          </button>
          {acc.clip_path ? (
            <video
              src={getClipUrl(acc.id, acc.clip_path)}
              controls
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-contain"
            />
          ) : (
            acc.snapshot_path ? (
              <img
                src={getSnapshotUrl(acc.id, acc.snapshot_path)}
                alt="Snapshot"
                className="absolute inset-0 w-full h-full object-contain"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-white/30 text-sm">No media available</span>
              </div>
            )
          )}
        </div>

        {/* Info */}
        <div className="px-4 py-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${sty.cls}`}>
                {sty.label}
              </span>
              <span className="text-[10px] text-gray-500 font-mono">#{acc.id}</span>
              <span className="text-[10px] text-gray-400">{fmtAbsolute(acc.detected_at)}</span>
            </div>
            <p className="text-white text-sm font-semibold capitalize">
              {vehicleTitle(acc)}
            </p>
            <p className="text-gray-400 text-xs mt-0.5">
              {acc.camera_id}{acc.zone_name ? ` · ${acc.zone_name}` : ''}
              {' · '}{Math.round(acc.confidence * 100)}% confidence
            </p>
          </div>
          <VehicleChips vehicles={acc.vehicles} />
        </div>
      </div>
    </div>
  )
}
```

Replace it with:

```tsx
/**
 * Video + status/vehicle-info content for one accident event. Container-
 * agnostic on purpose — it renders no overlay/backdrop/close-button chrome
 * of its own, so the same content works inside Sheet (Clips) or a plain
 * inline panel (Alerts' master-detail). The wrapper owns open/close.
 */
export const AccidentDetailContent = ({ acc }: { acc: StoredAccident }) => (
  <div className="bg-[#111] rounded-2xl overflow-hidden">
    {/* Video */}
    <div className="relative aspect-video bg-black">
      {acc.clip_path ? (
        <video
          key={acc.clip_path}
          src={getClipUrl(acc.id, acc.clip_path)}
          controls
          autoPlay
          playsInline
          className="absolute inset-0 w-full h-full object-contain"
        />
      ) : (
        acc.snapshot_path ? (
          <img
            src={getSnapshotUrl(acc.id, acc.snapshot_path)}
            alt="Snapshot"
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-white/30 text-sm">No media available</span>
          </div>
        )
      )}
    </div>

    {/* Info */}
    <div className="px-4 py-3 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <StatusBadge status={acc.status} />
          <span className="text-[10px] text-gray-500 font-mono">#{acc.id}</span>
          <span className="text-[10px] text-gray-400">{fmtAbsolute(acc.detected_at)}</span>
        </div>
        <p className="text-white text-sm font-semibold capitalize">
          {vehicleTitle(acc)}
        </p>
        <p className="text-gray-400 text-xs mt-0.5">
          {acc.camera_id}{acc.zone_name ? ` · ${acc.zone_name}` : ''}
          {' · '}{Math.round(acc.confidence * 100)}% confidence
        </p>
      </div>
      <VehicleChips vehicles={acc.vehicles} />
    </div>
  </div>
)
```

Note the `key={acc.clip_path}` on `<video>` is preserved from the original (forces remount when the clip changes, e.g. navigating between accidents in the Alerts detail panel without a full unmount of the wrapper).

- [ ] **Step 3: Update imports** — add the `StatusBadge` import, remove now-unused `CloseOutlined` and `useEffect` if nothing else in the file uses them

At the top of `frontend/src/components/detection/AccidentDisplay.tsx`, change:

```tsx
import { useEffect } from 'react'
import { CloseOutlined, DirectionsCarOutlined } from '@mui/icons-material'
import { getClipUrl, getSnapshotUrl, type StoredAccident } from '../../api/accidents'
```

to:

```tsx
import { DirectionsCarOutlined } from '@mui/icons-material'
import { getClipUrl, getSnapshotUrl, type StoredAccident } from '../../api/accidents'
import { StatusBadge } from '../ui/StatusBadge'
```

(`useEffect` and `CloseOutlined` were only used by the removed `ClipViewer` keyboard-handling/close-button — confirm via a search for `useEffect(` and `CloseOutlined` elsewhere in this same file before deleting the imports; if either is still used elsewhere in the file, keep that import.)

- [ ] **Step 4: Verify it compiles — expect one new error naming every remaining `ClipViewer` caller**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -iE "ClipViewer|AccidentDisplay"`
Expected: an error in `AlertsPage.tsx` where `HistoryRow` still imports/uses `ClipViewer` (e.g. `Module '"../../components/detection/AccidentDisplay"' has no exported member 'ClipViewer'`). This is expected and gets fixed in Task 12 — do not "fix" it here by keeping a `ClipViewer` shim; the task ordering below has Clips (Task 9) and Alerts (Task 12) both migrate off it before the codebase needs to compile clean again. If working through tasks strictly in order, this intermediate broken state is fine; if you need `main`/this branch to build at every commit, do Task 9 and Task 12's `HistoryRow`/`ClipsPage` migration in the same commit as this one instead of separately.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/detection/AccidentDisplay.tsx
git commit -m "refactor(alerts,clips): extract AccidentDetailContent from ClipViewer, use StatusBadge"
```

---

## Task 7: Incident Clips — day-grouped grid with `SectionHeader`

**Files:**
- Modify: `frontend/src/pages/clips/ClipsPage.tsx`

**Interfaces:**
- Consumes: `SectionHeader` from Task 2, `StoredAccident['detected_at']` (ISO string, already on every clip from `useClipsData`).
- Produces: a `groupByDay(clips: StoredAccident[]): { label: string; items: StoredAccident[] }[]` helper, used only within this file (not exported — no other page needs date-grouping yet).

- [ ] **Step 1: Add the grouping helper above the `ClipsPage` component**

In `frontend/src/pages/clips/ClipsPage.tsx`, add this function after the existing `STATUS_OPTIONS` constant and before `export const ClipsPage`:

```tsx
const dayLabel = (iso: string): string => {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, yesterday)) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

const groupByDay = (clips: StoredAccident[]): { label: string; items: StoredAccident[] }[] => {
  const groups: { label: string; items: StoredAccident[] }[] = []
  for (const clip of clips) {
    const label = dayLabel(clip.detected_at)
    const last = groups[groups.length - 1]
    if (last && last.label === label) {
      last.items.push(clip)
    } else {
      groups.push({ label, items: [clip] })
    }
  }
  return groups
}
```

This assumes `filtered` (the existing filtered-clips array) is already sorted newest-first, which it is — `fetchAccidents` orders by `detected_at.desc()` server-side (confirmed in `backend/app/api/v1/accidents.py`) and the client-side filters in `useClipsData`/`ClipsPage` don't re-sort. Grouping by simple "does the label match the previous group" is correct and cheap given that ordering.

- [ ] **Step 2: Add the import and use the grouping in the render**

At the top of the file, add:

```tsx
import { SectionHeader } from '../../components/ui/SectionHeader'
```

Find the grid-rendering block:

```tsx
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filtered.map((acc, i) => (
                <div key={acc.id} className={`card-enter anim-delay-${Math.min(i, 5)}`}>
                  <ClipCard acc={acc} onPlay={() => setPlaying(acc)} />
                </div>
              ))}
            </div>
```

Replace it with:

```tsx
            <div className="space-y-5">
              {groupByDay(filtered).map((group) => (
                <div key={group.label}>
                  <SectionHeader title={group.label} className="mb-2 sticky top-0 bg-gray-50/95 backdrop-blur-sm py-1.5 z-10" />
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                    {group.items.map((acc, i) => (
                      <div key={acc.id} className={`card-enter anim-delay-${Math.min(i, 5)}`}>
                        <ClipCard acc={acc} onPlay={() => setPlaying(acc)} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
```

The sticky header's `bg-gray-50/95` assumes the page's scroll container background is `gray-50` — confirm this against the actual current background class on the scrolling container (`<div className="flex-1 min-h-0 overflow-y-auto">` a few lines up); if that background is a different shade, match the sticky header's background to it so there's no visible seam when it sticks.

- [ ] **Step 3: Verify it compiles and renders real grouped data**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "ClipsPage"`
Expected: no output.

Then start the dev server (`npm run dev`) against the real backend, open `/clips`, and confirm: clips are visually grouped under "Today"/"Yesterday"/date headers instead of one flat grid, and the header sticks to the top of the scroll area while scrolling past a large group.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/clips/ClipsPage.tsx
git commit -m "feat(clips): group clip grid by day with sticky SectionHeader"
```

---

## Task 8: Incident Clips — `SegmentedControl` for status filter

**Files:**
- Modify: `frontend/src/pages/clips/ClipsPage.tsx`

**Interfaces:**
- Consumes: `SegmentedControl` from Task 3.

- [ ] **Step 1: Add the import**

```tsx
import { SegmentedControl } from '../../components/ui/SegmentedControl'
```

- [ ] **Step 2: Replace the status filter button row**

Find:

```tsx
        <div className="flex items-center bg-white border border-gray-200 rounded-md overflow-hidden shrink-0">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatus(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium border-r border-gray-100 last:border-r-0
                transition-colors ${
                status === opt.value
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
```

Replace with:

```tsx
        <SegmentedControl
          options={STATUS_OPTIONS}
          value={status}
          onChange={setStatus}
          className="shrink-0"
        />
```

`STATUS_OPTIONS` already has the shape `{ value: StatusFilter; label: string }[]` that `SegmentedControl` expects — no data changes needed, only the rendering.

- [ ] **Step 3: Verify it compiles and looks right**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "ClipsPage"`
Expected: no output.

Check the dev server: the status filter should now render as a pill-track segmented control instead of a bordered button row, and clicking each option still filters the grid correctly.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/clips/ClipsPage.tsx
git commit -m "feat(clips): use SegmentedControl for status filter"
```

---

## Task 9: Incident Clips — `Sheet` + `AccidentDetailContent` replacing the old viewer

**Files:**
- Modify: `frontend/src/pages/clips/ClipsPage.tsx`

**Interfaces:**
- Consumes: `Sheet` from Task 5, `AccidentDetailContent` from Task 6.

- [ ] **Step 1: Update imports**

Find:

```tsx
import { ClipViewer, matchesSearch } from '../../components/detection/AccidentDisplay'
```

Replace with:

```tsx
import { AccidentDetailContent, matchesSearch } from '../../components/detection/AccidentDisplay'
import { Sheet } from '../../components/ui/Sheet'
```

- [ ] **Step 2: Replace the viewer render at the bottom of the component**

Find:

```tsx
      {playing && <ClipViewer acc={playing} onClose={() => setPlaying(null)} />}
```

Replace with:

```tsx
      <Sheet open={playing !== null} onClose={() => setPlaying(null)}>
        {playing && <AccidentDetailContent acc={playing} />}
      </Sheet>
```

(`Sheet` renders `null` when `open` is false regardless of `children`, so guarding `playing &&` inside the children as well just avoids passing `acc={null}`-shaped props into `AccidentDetailContent`, which requires a non-null `acc`.)

- [ ] **Step 3: Verify it compiles and the sheet opens correctly**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "ClipsPage"`
Expected: no output.

Dev server check: clicking a `ClipCard` should now slide up a bottom sheet (mobile) / centered sheet (desktop) instead of the old full-screen dark modal — video still plays, status/vehicle info still shows, Escape and backdrop-click still close it.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/clips/ClipsPage.tsx
git commit -m "feat(clips): replace centered modal with Sheet + AccidentDetailContent"
```

---

## Task 10: Alerts & Review — master-detail shell (desktop) with mobile fallback

This is the largest task — it replaces per-row expand state with page-level selection. Read all of Task 10, 11, and 12 before starting; they touch the same file and are easiest to do as one continuous edit even though they're listed as separate reviewable units.

**Files:**
- Modify: `frontend/src/pages/alerts/AlertsPage.tsx`

**Interfaces:**
- Consumes: `Card` (Task 1), `SegmentedControl` (Task 3), `StatusBadge` (Task 4), `AccidentDetailContent` (Task 6).
- Produces: a page-level `selectedId: number | null` state (replacing `AlertRow`/`PendingRow`'s local `open` state and `ExpandedPanel`), and a simplified row component shape shared across all three tabs.

- [ ] **Step 1: Remove the per-row expand infrastructure**

In `frontend/src/pages/alerts/AlertsPage.tsx`, delete the entire `ExpandedPanel` component (currently lines ~193–265, from `const ExpandedPanel = ({` through its closing `}`) — its content becomes part of the new detail panel in Task 12, not a per-row expandable block.

- [ ] **Step 2: Simplify `AlertRow` to a selectable list item (no local expand state, no inline actions)**

Replace the entire `AlertRow` component with:

```tsx
const AlertRow = ({
  acc,
  selected,
  onSelect,
}: {
  acc:       StoredAccident
  selected:  boolean
  onSelect:  () => void
}) => {
  const priority = toPriority(acc.confidence)
  const cfg      = PRI[priority]

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-stretch text-left transition-colors ${
        selected ? 'bg-[#008080]/5' : 'hover:bg-gray-50'
      }`}
    >
      <div className={`w-0.5 shrink-0 ${cfg.stripe}`} />
      <div className="flex-1 flex items-center gap-3 px-4 py-3 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0 w-20">
          <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
          <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.labelColor}`}>
            {cfg.label}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate capitalize">
            {vehicleTitle(acc)}
          </p>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-[11px] text-gray-500 flex items-center gap-1 shrink-0">
              <VideocamOutlined style={{ fontSize: 11 }} />
              {acc.camera_id}
            </span>
            {acc.zone_name && (
              <span className="text-[11px] text-gray-400 flex items-center gap-1 truncate">
                <PlaceOutlined style={{ fontSize: 11 }} />
                {acc.zone_name}
              </span>
            )}
          </div>
        </div>
        <div className="hidden sm:flex flex-col items-end shrink-0 w-16 text-right">
          <span className="text-xs text-gray-600">{timeAgo(acc.detected_at)}</span>
          <span className="text-[10px] text-gray-400 font-mono">
            {Math.round(acc.confidence * 100)}%
          </span>
        </div>
      </div>
    </button>
  )
}
```

This drops the old inline "Mark as False Positive" button and expand chevron — that action now lives in the detail panel (Task 12), reachable only after selecting the row, matching the master-detail pattern (actions act on "the currently open thing," not on a collapsed row you haven't looked at yet).

- [ ] **Step 3: Simplify `PendingRow` the same way — selectable, actions move to the detail panel**

Replace the entire `PendingRow` component with:

```tsx
const PendingRow = ({
  acc,
  selected,
  onSelect,
}: {
  acc:       StoredAccident
  selected:  boolean
  onSelect:  () => void
}) => {
  const pct       = Math.round(acc.confidence * 100)
  const threshold = Math.round(acc.confirmed_threshold * 100)

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-stretch text-left transition-colors ${
        selected ? 'bg-[#008080]/5' : 'hover:bg-gray-50'
      }`}
    >
      <div className="w-0.5 shrink-0 bg-amber-400" />
      <div className="flex-1 px-4 py-3 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
            Review
          </span>
          <span className="text-[10px] text-gray-400 ml-auto">{timeAgo(acc.detected_at)}</span>
        </div>
        <p className="text-sm font-medium text-gray-900 truncate capitalize">
          {vehicleTitle(acc)}
        </p>
        <div className="flex items-center gap-2 mt-1.5">
          <div className="w-20 h-1 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] text-gray-400 font-mono shrink-0">
            {pct}% / {threshold}%
          </span>
        </div>
      </div>
    </button>
  )
}
```

- [ ] **Step 4: Simplify `HistoryRow` — selectable, no more inline `ClipViewer`**

Replace the entire `HistoryRow` component (which currently manages its own `viewer`/`imgErr` state and renders `ClipViewer`) with:

```tsx
const HistoryRow = ({
  acc,
  selected,
  onSelect,
}: {
  acc:       StoredAccident
  selected:  boolean
  onSelect:  () => void
}) => {
  const [imgErr, setImgErr] = useState(false)

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
        selected ? 'bg-[#008080]/5' : 'hover:bg-gray-50'
      }`}
    >
      <div className={`w-0.5 self-stretch rounded-full shrink-0 ${
        acc.status === 'confirmed' || acc.status === 'dispatched' ? 'bg-green-400' :
        acc.status === 'escalated' ? 'bg-orange-400' :
        acc.status === 'pending'   ? 'bg-amber-400' :
        acc.status === 'rejected'  ? 'bg-red-400' : 'bg-gray-300'
      }`} />
      <div className="shrink-0 w-16 h-10 rounded overflow-hidden bg-gray-200">
        {acc.snapshot_path && !imgErr ? (
          <img
            src={getSnapshotUrl(acc.id, acc.snapshot_path)}
            alt="Snapshot"
            className="w-full h-full object-cover"
            onError={() => setImgErr(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <VideocamOutlined style={{ fontSize: 14 }} className="text-gray-300" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <StatusBadge status={acc.status} />
          <span className="text-xs font-medium text-gray-800 capitalize truncate">
            {vehicleTitle(acc)}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-gray-400">
          <span className="flex items-center gap-0.5">
            <VideocamOutlined style={{ fontSize: 10 }} />{acc.camera_id}
          </span>
          {acc.zone_name && (
            <span className="flex items-center gap-0.5">
              <PlaceOutlined style={{ fontSize: 10 }} />{acc.zone_name}
            </span>
          )}
          <span>{timeAgo(acc.detected_at)}</span>
        </div>
      </div>
      {acc.clip_path && (
        <PlayCircleOutlineOutlined style={{ fontSize: 16 }} className="text-gray-300 shrink-0" />
      )}
    </button>
  )
}
```

- [ ] **Step 5: Verify (partial — the page component itself isn't wired up yet, that's Task 11/12)**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "AlertsPage"`
Expected: several errors — `AlertRow`/`PendingRow`/`HistoryRow` are now called with a `selected`/`onSelect` shape the page component (further down in the same file) doesn't yet provide, and `ClipViewer`/`ExpandedPanel` no longer exist. This is expected at this checkpoint; Task 11 and Task 12 fix the calling code. Do not attempt to make this task compile clean in isolation — commit it as an intentional mid-refactor checkpoint (or squash Steps 1–4 here with Task 11/12 into one commit if you'd rather not have a broken intermediate commit in history).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/alerts/AlertsPage.tsx
git commit -m "refactor(alerts): simplify rows to selectable list items, remove per-row expand state"
```

---

## Task 11: Alerts & Review — page-level selection state, `SegmentedControl` tabs, master-detail layout

**Files:**
- Modify: `frontend/src/pages/alerts/AlertsPage.tsx`

**Interfaces:**
- Consumes: rows from Task 10, `SegmentedControl` from Task 3.
- Produces: `selectedId: number | null` state and a `selectedAcc` derived value, consumed by Task 12's detail panel.

- [ ] **Step 1: Update imports**

Find:

```tsx
import {
  STATUS_LABEL, ClipViewer, VehicleChips,
  vehicleTitle, timeAgo, fmtAbsolute, matchesSearch,
} from '../../components/detection/AccidentDisplay'
```

Replace with:

```tsx
import {
  AccidentDetailContent, VehicleChips,
  vehicleTitle, timeAgo, fmtAbsolute, matchesSearch,
} from '../../components/detection/AccidentDisplay'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import { StatusBadge } from '../../components/ui/StatusBadge'
```

(`STATUS_LABEL` is no longer imported directly here — `StatusBadge` and `AccidentDetailContent` both already resolve it internally. If anything else in this file still reads `STATUS_LABEL` directly, keep that import instead of removing it — check with a search before deleting.)

- [ ] **Step 2: Add selection state to the `AlertsPage` component**

Find:

```tsx
  const [search,   setSearch]   = useState('')
  const [severity, setSeverity] = useState<SevFilter>('all')
  const [time,     setTime]     = useState<TimeFilter>('24h')
```

Add directly below it:

```tsx
  const [selectedId, setSelectedId] = useState<number | null>(null)
```

- [ ] **Step 3: Clear selection on tab change**

Find `handleTabChange`:

```tsx
  const handleTabChange = (t: Tab) => {
    setTab(t)
    setSearch('')
    setSeverity('all')
    setSearchParams(t === 'alerts' ? {} : { tab: t }, { replace: true })
  }
```

Add `setSelectedId(null)` to it:

```tsx
  const handleTabChange = (t: Tab) => {
    setTab(t)
    setSearch('')
    setSeverity('all')
    setSelectedId(null)
    setSearchParams(t === 'alerts' ? {} : { tab: t }, { replace: true })
  }
```

- [ ] **Step 4: Compute the currently-selected accident**

Add this after the existing `filteredHistory`/`isFiltered`/`count` block (right before the `return (`):

```tsx
  const currentList = tab === 'alerts' ? filteredConfirmed : tab === 'pending' ? filteredPending : filteredHistory
  const selectedAcc = currentList.find((a) => a.id === selectedId) ?? null
```

- [ ] **Step 5: Replace the tab button row with `SegmentedControl`**

Find:

```tsx
      {/* Tabs */}
      <div className="flex items-end border-b border-gray-200 gap-0 shrink-0">
        {([
          { t: 'alerts'  as Tab, label: 'Live Alerts',    count: confirmed.length, color: 'bg-red-100 text-red-700',    icon: null },
          { t: 'pending' as Tab, label: 'Pending Review', count: pending.length,   color: 'bg-amber-100 text-amber-700', icon: null },
          { t: 'history' as Tab, label: 'All Accidents',  count: history.length,   color: 'bg-gray-100 text-gray-600',  icon: <HistoryOutlined style={{ fontSize: 14 }} /> },
        ] as const).map(({ t, label, count: c, color, icon }) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTabChange(t)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium
              border-b-2 -mb-px transition-colors ${
              tab === t
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {icon}{label}
            {c > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${color}`}>
                {c}
              </span>
            )}
          </button>
        ))}
      </div>
```

Replace with:

```tsx
      {/* Tabs */}
      <div className="shrink-0">
        <SegmentedControl
          options={[
            { value: 'alerts' as Tab,  label: 'Live Alerts',    badge: confirmed.length },
            { value: 'pending' as Tab, label: 'Pending Review', badge: pending.length   },
            { value: 'history' as Tab, label: 'All Accidents',  badge: history.length   },
          ]}
          value={tab}
          onChange={handleTabChange}
        />
      </div>
```

(`HistoryOutlined` import may now be unused if nothing else in the file references it — check before removing the import.)

- [ ] **Step 6: Restructure the list area into a two-column master-detail layout**

Find the entire "List — fills remaining space and scrolls independently" block (from `{/* List — fills remaining space and scrolls independently */}` through its closing, right before the final `</div>` of the component's return). Replace the whole block with:

```tsx
      {/* Master-detail — narrows to a single column below lg */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-gray-200 border-t-gray-500
            rounded-full animate-spin" />
          <p className="text-xs text-gray-400">Loading…</p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex gap-3">
          {/* List column — full width until a row is selected on narrow screens */}
          <div className={`min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto
            ${selectedAcc ? 'hidden lg:block lg:w-[22rem] lg:shrink-0' : 'flex-1'}`}>
            {tab === 'alerts' ? (
              filteredConfirmed.length === 0 ? (
                <EmptyState filtered={isFiltered} tab="alerts" />
              ) : (
                <>
                  <ListHeader
                    left={`Confirmed · confidence ≥ ${confirmed[0] ? Math.round(confirmed[0].confirmed_threshold * 100) : 0}%`}
                    right={`${count} result${count !== 1 ? 's' : ''}`}
                  />
                  {filteredConfirmed.map((a) => (
                    <AlertRow key={a.id} acc={a} selected={a.id === selectedId} onSelect={() => setSelectedId(a.id)} />
                  ))}
                </>
              )
            ) : tab === 'pending' ? (
              filteredPending.length === 0 ? (
                <EmptyState filtered={isPendingFiltered} tab="pending" />
              ) : (
                <>
                  <ListHeader left="Awaiting verification" right={`${count} item${count !== 1 ? 's' : ''}`} />
                  {filteredPending.map((a) => (
                    <PendingRow key={a.id} acc={a} selected={a.id === selectedId} onSelect={() => setSelectedId(a.id)} />
                  ))}
                </>
              )
            ) : (
              filteredHistory.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-16 text-center">
                  <HistoryOutlined style={{ fontSize: 28 }} className="text-gray-200" />
                  <p className="text-sm font-medium text-gray-400">
                    {isHistoryFiltered ? 'No results match your search' : 'No accident records yet'}
                  </p>
                </div>
              ) : (
                <>
                  <ListHeader left="All accident events · newest first" right={`${count} record${count !== 1 ? 's' : ''}`} />
                  {filteredHistory.map((a) => (
                    <HistoryRow key={a.id} acc={a} selected={a.id === selectedId} onSelect={() => setSelectedId(a.id)} />
                  ))}
                </>
              )
            )}
          </div>

          {/* Detail column — see Task 12 for its content */}
          {selectedAcc && (
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto">
              {/* AccidentDetailPanel goes here — added in Task 12 */}
            </div>
          )}
        </div>
      )}
```

`HistoryOutlined` stays imported/used here (the empty-history-state icon), so do not remove that import after all — Step 5's note about checking before removing applies; this step re-confirms it's still needed.

The list column's responsive classes (`hidden lg:block lg:w-[22rem] lg:shrink-0` when something is selected, vs `flex-1` when nothing is selected) implement the mobile fallback from the spec: below the `lg` breakpoint, selecting a row hides the list entirely and the detail column becomes the only visible thing (full width, since it's not given a competing `hidden` class) — Task 13 adds the back button needed to return to the list on narrow screens; without it, a mobile user could get stuck on the detail view with no way back, so do not skip Task 13.

- [ ] **Step 7: Verify — expect the file to compile clean now except for the empty detail-column placeholder comment (no TypeScript error from a comment) and confirm the list/tabs render**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "AlertsPage"`
Expected: no output (Task 10's intermediate errors are now resolved by this task's rewiring).

Dev server check: `/alerts` loads, the three tabs render as a segmented control with correct counts, clicking a row highlights it (teal-tinted background) and on wide screens the list narrows to a left column — the right column is currently empty (Task 12 fills it), which is expected at this checkpoint.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/pages/alerts/AlertsPage.tsx
git commit -m "feat(alerts): master-detail layout with SegmentedControl tabs and selection state"
```

---

## Task 12: Alerts & Review — detail panel content (`AccidentDetailContent` + per-tab review actions)

**Files:**
- Modify: `frontend/src/pages/alerts/AlertsPage.tsx`

**Interfaces:**
- Consumes: `AccidentDetailContent` (Task 6), `selectedAcc`/`tab`/`selectedId` (Task 11), existing `reviewAccident` API call (unchanged).
- Produces: an `AccidentDetailPanel` component local to this file, filling the placeholder from Task 11 Step 6.

- [ ] **Step 1: Add the `AccidentDetailPanel` component**

Add this new component above `export const AlertsPage = () => {` (after `ListHeader`, in the same position `ExpandedPanel` used to occupy before Task 10 removed it):

```tsx
// ── Detail panel (master-detail right column) ─────────────────────────────────

const AccidentDetailPanel = ({
  acc,
  tab,
  onReviewed,
}: {
  acc:        StoredAccident
  tab:        Tab
  onReviewed: (id: number, action: ReviewAction) => void
}) => {
  const [busy, setBusy] = useState(false)

  const act = async (action: ReviewAction) => {
    setBusy(true)
    try {
      await reviewAccident(acc.id, action)
      onReviewed(acc.id, action)
    } catch { /* keep on error */ }
    finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col">
      <AccidentDetailContent acc={acc} />

      {/* Actions — differ by which tab this accident came from */}
      <div className="px-4 py-3 border-t border-gray-100">
        {tab === 'pending' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => act('confirm')}
              className="flex items-center gap-1.5 text-xs font-semibold text-white
                bg-red-600 hover:bg-red-700 rounded-lg px-3 py-2 transition-colors disabled:opacity-40"
            >
              <CheckCircleOutlined style={{ fontSize: 14 }} />
              Confirm
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act('escalate')}
              className="flex items-center gap-1.5 text-xs font-semibold text-white
                bg-orange-500 hover:bg-orange-600 rounded-lg px-3 py-2 transition-colors disabled:opacity-40"
            >
              <ArrowUpwardOutlined style={{ fontSize: 14 }} />
              Escalate
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act('reject')}
              className="flex items-center gap-1.5 text-xs font-medium text-gray-600
                bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-2 transition-colors disabled:opacity-40"
            >
              <CancelOutlined style={{ fontSize: 14 }} />
              Reject
            </button>
          </div>
        ) : tab === 'alerts' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => act('reject')}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-500
              bg-white border border-gray-200 hover:border-gray-300 hover:text-gray-700
              rounded-lg px-3 py-2 transition-colors disabled:opacity-40"
          >
            <CancelOutlined style={{ fontSize: 14 }} />
            Mark as False Positive
          </button>
        ) : (
          <p className="text-[11px] text-gray-400">
            Historical record — no further action available.
          </p>
        )}
      </div>
    </div>
  )
}
```

This consolidates what were three different inline action sets (`AlertRow`'s false-positive button, `PendingRow`'s confirm/escalate/reject, `HistoryRow`'s none) into one panel that switches on `tab` — matching the spec's "all three tabs share this one master-detail layout" requirement.

- [ ] **Step 2: Wire it into the placeholder from Task 11**

Find (the placeholder comment from Task 11 Step 6):

```tsx
          {/* Detail column — see Task 12 for its content */}
          {selectedAcc && (
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto">
              {/* AccidentDetailPanel goes here — added in Task 12 */}
            </div>
          )}
```

Replace with:

```tsx
          {/* Detail column */}
          {selectedAcc && (
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto">
              <AccidentDetailPanel
                acc={selectedAcc}
                tab={tab}
                onReviewed={(id, action) => {
                  setSelectedId(null)
                  if (tab === 'pending') handleReviewed(id, action)
                  else if (tab === 'alerts') handleConfirmedReviewed(id)
                }}
              />
            </div>
          )}
```

Selection clears (`setSelectedId(null)`) whenever a review action completes, since the reviewed item is about to disappear from `filteredPending`/`filteredConfirmed` (the existing `handleReviewed`/`handleConfirmedReviewed` callbacks already filter it out of state) — leaving `selectedId` pointed at a now-gone item would make `selectedAcc` resolve to `null` anyway via the `.find(...) ?? null` in Task 11 Step 4, but clearing it explicitly avoids a one-frame flash of an empty-but-still-`selectedAcc`-truthy detail column.

- [ ] **Step 3: Verify it compiles and review actions work end-to-end**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "AlertsPage"`
Expected: no output.

Dev server check against the real backend: select a Pending item, confirm the panel shows Confirm/Escalate/Reject; click Reject on a real pending item, confirm it disappears from the list and the detail panel closes (selection cleared). Select a History item, confirm the panel shows video + info with no action buttons, just the "no further action" message.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/alerts/AlertsPage.tsx
git commit -m "feat(alerts): wire AccidentDetailPanel with per-tab review actions into master-detail"
```

---

## Task 13: Alerts & Review — mobile back navigation

**Files:**
- Modify: `frontend/src/pages/alerts/AlertsPage.tsx`

**Interfaces:**
- Consumes: `selectedAcc`/`setSelectedId` from Task 11.

- [ ] **Step 1: Add a back button to the detail column, visible only below the `lg` breakpoint**

Find the detail column wrapper from Task 12:

```tsx
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto">
              <AccidentDetailPanel
```

Replace with:

```tsx
            <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="lg:hidden flex items-center gap-1 px-4 py-2.5 text-xs font-medium
                  text-gray-500 hover:text-gray-700 border-b border-gray-100"
              >
                <ChevronRightOutlined style={{ fontSize: 14 }} className="rotate-180" />
                Back to list
              </button>
              <AccidentDetailPanel
```

`ChevronRightOutlined` is already imported in this file (used elsewhere before Task 10's row simplification removed its other usages — confirm it's still in the import list at the top of the file; if Task 10 removed it because nothing else used it, re-add `ChevronRightOutlined` to the `@mui/icons-material` import).

- [ ] **Step 2: Verify on a narrow viewport**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "AlertsPage"`
Expected: no output.

Dev server check: resize the browser below `lg` (or use device toolbar at a phone width), select a row — list should disappear entirely, detail panel takes the full width with a visible "Back to list" button at its top; clicking it returns to the list. Resize back above `lg` with a row selected — both columns should show side by side with no back button visible (the `lg:hidden` class hides it there).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/alerts/AlertsPage.tsx
git commit -m "feat(alerts): add mobile back-to-list navigation for master-detail"
```

---

## Task 14: Reports & Analytics — wrap panels in `Card`

Every Reports panel container follows the same `bg-white rounded-xl border border-gray-100 shadow-sm ...` pattern today (confirmed by reading all 8 files while writing this plan). Each sub-step below is one file, with exact line numbers as they stood at plan-writing time — if the file has changed since, match by the quoted content instead of the line number.

**Files:**
- Modify: `frontend/src/pages/reports/components/KpiCard.tsx`
- Modify: `frontend/src/pages/reports/components/DetectionMetricsPanel.tsx` (three separate containers in this one file)
- Modify: `frontend/src/pages/reports/components/CameraTable.tsx`
- Modify: `frontend/src/pages/reports/components/IncidentLog.tsx`
- Modify: `frontend/src/pages/reports/components/ResponseDistChart.tsx`
- Modify: `frontend/src/pages/reports/components/SeverityDonut.tsx`
- Modify: `frontend/src/pages/reports/components/TrendChart.tsx`
- Modify: `frontend/src/pages/reports/components/ZoneBarChart.tsx`
- **Not modified:** `frontend/src/pages/reports/components/KpiStrip.tsx` — it's a `grid grid-cols-4` wrapper around 4 `KpiCard` instances with no card container of its own; wrapping `KpiCard` (below) is sufficient.

**Interfaces:**
- Consumes: `Card` from Task 1 (including its `style` passthrough).

- [ ] **Step 1: `KpiCard.tsx`**

Add near the top of the file: `import { Card } from '../../../components/ui/Card'`

Find (lines 10-12):
```tsx
export const KpiCard = ({ label, value, delta, visual, sub, className = '' }: KpiCardProps) => (
  <div className={`bg-white rounded-xl border border-gray-100 p-3 flex flex-col
    shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>
```
Replace with:
```tsx
export const KpiCard = ({ label, value, delta, visual, sub, className = '' }: KpiCardProps) => (
  <Card padded={false} className={`p-3 flex flex-col ${className}`}>
```
Find (line 36): `  </div>` (the one immediately before the file's final `)` — the outermost, matching the opening div above; every other `</div>` in this file belongs to the header row or visual/sub blocks nested inside it, not this one).
Replace with: `  </Card>`

- [ ] **Step 2: `DetectionMetricsPanel.tsx` — three containers**

Add near the top: `import { Card } from '../../../components/ui/Card'`

**Container A — `MetricCard`'s own wrapper (lines 22-25 opening, line 43 closing):**

Find:
```tsx
    <div
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex flex-col"
      style={{ borderTop: `3px solid ${accentColor}` }}
    >
```
Replace with:
```tsx
    <Card
      padded={false}
      className="p-3 flex flex-col"
      style={{ borderTop: `3px solid ${accentColor}` }}
    >
```
Find the matching closing tag — it's the line right before `)\n}\n\n// ── Precision trend chart`, i.e. the last `</div>` inside `MetricCard`'s `return (...)`. Replace that one `</div>` with `</Card>`.

**Container B — the panel's own outer wrapper (line 170 opening, line 250 closing):**

Find: `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 card-enter anim-delay-1">`
Replace with: `    <Card className="card-enter anim-delay-1">`

(No `padded={false}` here — the original used `p-4`, which is `Card`'s own default padding, so just omit the padding-related className entirely and let `Card`'s default apply.)

Find the matching closing tag — the `</div>` immediately before `)\n}\n\nexport default DetectionMetricsPanel`.
Replace with: `</Card>`

**Container C — the inline 5th "Avg Response Time" card (lines 219-222 opening, line 232 closing):**

Find:
```tsx
        <div
          className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex flex-col"
          style={{ borderTop: '3px solid #22c55e' }}
        >
```
Replace with:
```tsx
        <Card
          padded={false}
          className="p-3 flex flex-col"
          style={{ borderTop: '3px solid #22c55e' }}
        >
```
Find the matching closing `</div>` — it's the one immediately followed by `</div>` (closing the grid) and then the "Precision + response-time trend chart" comment. It's the first of two consecutive closing divs at that point in the file — the first is this card's, the second is the `grid grid-cols-5` wrapper's (leave that second one alone, it's a plain grid div, not a card).
Replace that first one with: `</Card>`

- [ ] **Step 3: `CameraTable.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 56): `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden card-enter anim-delay-3">`
Replace with: `    <Card padded={false} className="overflow-hidden card-enter anim-delay-3">`

Find the matching closing tag — the `</div>` immediately before the final `)\n}\n\nexport default CameraTable` (it comes right after the inner `</div>` that closes the `overflow-y-auto` scroll wrapper — that inner one stays a `</div>`, only the outermost changes).
Replace with: `</Card>`

- [ ] **Step 4: `IncidentLog.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 43): `      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden card-enter anim-delay-5">`
Replace with: `      <Card padded={false} className="overflow-hidden card-enter anim-delay-5">`

Find the matching closing tag — the `</div>` right before `{activeClip && (` (this file wraps its card in a `<>...</>` fragment alongside the conditional `ClipModal`, so the card's own closing tag is not the file's last line — it's the one right before the `ClipModal` conditional block).
Replace with: `</Card>`

- [ ] **Step 5: `ResponseDistChart.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 19): `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 card-enter anim-delay-3">`
Replace with: `    <Card padded={false} className="p-3 card-enter anim-delay-3">`

Find the matching closing tag — the `</div>` immediately before `)\n}\n\nexport default ResponseDistChart` (it directly follows the closing `</svg>`).
Replace with: `</Card>`

- [ ] **Step 6: `SeverityDonut.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 35): `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex flex-col card-enter anim-delay-2">`
Replace with: `    <Card padded={false} className="p-3 flex flex-col card-enter anim-delay-2">`

Find the matching closing tag — the `</div>` immediately before `)\n}\n\nexport default SeverityDonut` (it directly follows the closing `</div>` of the "Donut + Legend" flex row, which itself stays a plain `</div>`).
Replace with: `</Card>`

- [ ] **Step 7: `TrendChart.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 66): `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 card-enter anim-delay-1">`
Replace with: `    <Card padded={false} className="p-3 card-enter anim-delay-1">`

Find the matching closing tag — the `</div>` immediately before `)\n}\n\nexport default TrendChart` (it directly follows the closing `</svg>`).
Replace with: `</Card>`

- [ ] **Step 8: `ZoneBarChart.tsx`**

Add: `import { Card } from '../../../components/ui/Card'`

Find (line 17): `    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 card-enter anim-delay-3">`
Replace with: `    <Card padded={false} className="p-3 card-enter anim-delay-3">`

Find the matching closing tag — the `</div>` immediately before `)\n}\n\nexport default ZoneBarChart` (it directly follows the closing `</div>` of the `space-y-2.5` list, which itself stays a plain `</div>`).
Replace with: `</Card>`

- [ ] **Step 9: Verify all 8 files compile and Reports renders identically apart from the intended radius/shadow refinement**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "reports/"`
Expected: no output.

Dev server check: `/reports` still shows every panel in its existing grid position with existing content, including the colored top-border accents on the 5 detection-metric cards (Precision/F1/Recall/False-Alarm/Avg-Response) — only the container's corner radius and shadow should look subtly different (`Card`'s `rounded-2xl` vs. the old `rounded-xl`).

- [ ] **Step 10: Commit**

```bash
git add frontend/src/pages/reports/
git commit -m "feat(reports): wrap all panel containers in Card primitive"
```

---

## Task 15: Reports & Analytics — `SegmentedControl` for the time-range picker

**Files:**
- Modify: `frontend/src/pages/reports/components/ReportsHeader.tsx`

**Interfaces:**
- Consumes: `SegmentedControl` from Task 3.

- [ ] **Step 1: Update imports and replace the range-button row**

Find:

```tsx
import { FileDownloadOutlined } from '@mui/icons-material'
import type { TimeRange } from '../data'
```

Add:

```tsx
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
```

Find:

```tsx
    <div className="flex items-center bg-white border border-gray-200 rounded-xl p-1 gap-0.5 shadow-sm">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onRangeChange(r)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              range === r
                ? 'bg-[#008080] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            {r}
          </button>
        ))}
      </div>
```

Replace with:

```tsx
      <SegmentedControl
        options={RANGES.map((r) => ({ value: r, label: r }))}
        value={range}
        onChange={onRangeChange}
      />
```

Note this changes the active-segment color from teal-filled (`bg-[#008080] text-white`) to `SegmentedControl`'s standard `bg-white text-gray-900 shadow-sm` active style, consistent with every other `SegmentedControl` usage across the three pages — per the spec's restraint principle, teal is reserved for genuinely primary actions (like the `Export` button right next to this, which keeps its teal fill unchanged), not every selected-state indicator.

- [ ] **Step 2: Verify it compiles and the range picker still works**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "ReportsHeader"`
Expected: no output.

Dev server check: the 7D/30D/90D picker renders as a segmented control, clicking each option still updates the charts below it via the existing `onRangeChange` callback (unchanged data flow).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/reports/components/ReportsHeader.tsx
git commit -m "feat(reports): use SegmentedControl for time-range picker"
```

---

## Task 16: Reports & Analytics — `SectionHeader` groupings

**Files:**
- Modify: `frontend/src/pages/reports/ReportsPage.tsx`

**Interfaces:**
- Consumes: `SectionHeader` from Task 2.

- [ ] **Step 1: Add the import**

```tsx
import { SectionHeader } from '../../components/ui/SectionHeader'
```

- [ ] **Step 2: Insert section headers ahead of each existing row**

Find the body of `ReportsPage` (inside the scrollable `<div className="flex-1 min-h-0 overflow-y-auto ...">`):

```tsx
        {/* Row 1 — KPI summary */}
        <KpiStrip kpis={kpis} range={range} trend={trend} />

        {/* Row 2 — Detection performance metrics */}
        <DetectionMetricsPanel data={performance} />

        {/* Row 2 — Primary trend + severity breakdown */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8">
            <TrendChart data={trend} prevData={prevTrend} />
          </div>
          <div className="col-span-4">
            <SeverityDonut data={severity} prevData={prevSeverity} />
          </div>
        </div>

        {/* Row 3 — Diagnostics: zone activity · response timing · camera health */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-3">
            <ZoneBarChart data={zones} />
          </div>
          <div className="col-span-3">
            <ResponseDistChart data={responseDist} />
          </div>
          <div className="col-span-6">
            <CameraTable cameras={cameras} />
          </div>
        </div>

        {/* Row 4 — Incident detail log */}
        <IncidentLog incidents={incidents} />
```

Replace with:

```tsx
        {/* Overview */}
        <SectionHeader title="Overview" className="px-1" />
        <KpiStrip kpis={kpis} range={range} trend={trend} />
        <DetectionMetricsPanel data={performance} />

        {/* Trends */}
        <SectionHeader title="Trends" className="px-1 pt-2" />
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8">
            <TrendChart data={trend} prevData={prevTrend} />
          </div>
          <div className="col-span-4">
            <SeverityDonut data={severity} prevData={prevSeverity} />
          </div>
        </div>

        {/* Diagnostics */}
        <SectionHeader title="Diagnostics" className="px-1 pt-2" />
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-3">
            <ZoneBarChart data={zones} />
          </div>
          <div className="col-span-3">
            <ResponseDistChart data={responseDist} />
          </div>
          <div className="col-span-6">
            <CameraTable cameras={cameras} />
          </div>
        </div>

        {/* Incident Log */}
        <SectionHeader title="Incident Log" className="px-1 pt-2" />
        <IncidentLog incidents={incidents} />
```

The `space-y-3` already on the scroll container (confirmed in the current file) provides consistent vertical rhythm between these new headers and the rows below them — no extra margin utilities needed beyond the `pt-2` added to headers after the first, which gives groups slightly more separation from the previous group's last row than the default `space-y-3` alone.

- [ ] **Step 3: Verify it compiles and the page reads as clearly grouped**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -i "ReportsPage"`
Expected: no output.

Dev server check: `/reports` now shows "Overview," "Trends," "Diagnostics," and "Incident Log" as visible section titles above their respective panel groups, rather than one undifferentiated run of panels.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/reports/ReportsPage.tsx
git commit -m "feat(reports): add SectionHeader groupings for Overview/Trends/Diagnostics/Incident Log"
```

---

## Task 17: Color restraint verification pass

The spec calls for auditing decorative teal usage and toning it down while keeping teal for
interaction/status/brand-accent purposes. Having read every file this plan touches while writing
it, the actual decorative overuse in these three pages was one specific pattern: teal used as a
generic "this is selected" indicator on tab/filter controls (Alerts' old tab row, Clips' old
status filter, Reports' old range picker) — which Tasks 8, 11, and 15 already replaced with
`SegmentedControl`'s neutral white-on-gray-track active state. There is no further *decorative*
teal to remove beyond that. This task verifies that resolution landed everywhere it should, and
documents the *legitimate* remaining teal usage so a future pass doesn't mistake meaningful color
for leftover decoration and strip it.

**Files:**
- None modified — this is a verification pass with grep commands and a checklist, not a code change. If a verification step below finds a remaining decorative teal use this plan missed, fix it in the specific file it's found in, following the same neutral-gray substitution pattern `SegmentedControl` already established, then note it in that task's commit message.

- [ ] **Step 1: Confirm no leftover teal-as-selection-indicator remains outside what `SegmentedControl` now owns**

Run: `grep -rn "bg-\[#008080\] text-white" frontend/src/pages/alerts/ frontend/src/pages/clips/ frontend/src/pages/reports/`

Expected matches, and why each is legitimate (not decorative):
- Any hit inside `frontend/src/components/ui/SegmentedControl.tsx` itself is not applicable here (outside the three page directories being grepped).
- `IncidentLog.tsx`'s own severity filter buttons (`FILTERS.map` — a separate, smaller filter row this plan does not touch) — legitimate active-state indicator, out of scope for this plan (not one of the three redesigned pages' primary navigation, just an in-panel filter Task 16 didn't ask to change).
- `ReportsHeader.tsx`'s `Export` button — a primary call-to-action button, not a selection indicator; keep.
- `HistoryRow`-derived teal usage should be **absent** after Task 10 (the old "Play Clip" teal button became a plain icon indicator) — if this grep still shows a teal button in `AlertsPage.tsx`, Task 10 Step 4 wasn't applied correctly; go back and re-check it.

If the grep surfaces anything not on this list, evaluate it against the same test: does removing the color lose information (status/selection/primary-action), or was it just filling space? Fix only the latter.

- [ ] **Step 2: Confirm the legitimate semantic/interactive teal survived unchanged**

Run: `grep -rn "#008080" frontend/src/pages/reports/components/CameraTable.tsx frontend/src/pages/reports/components/IncidentLog.tsx frontend/src/pages/reports/components/DetectionMetricsPanel.tsx frontend/src/pages/reports/components/TrendChart.tsx frontend/src/pages/reports/components/SeverityDonut.tsx`

Expected: teal still appears in — `CameraTable`'s "online" status pill and uptime-health color function, `IncidentLog`'s "resolved" severity pill/dot and Play-clip button, `DetectionMetricsPanel`'s Precision metric's accent border (the one genuinely primary metric among the five), `TrendChart`'s primary data-series line/gradient/peak-dot, `SeverityDonut`'s "resolved" segment. None of these should have been touched by Tasks 14-16 (those tasks only changed container chrome via `Card`, not each chart's own internal color logic) — this step confirms that's still true, not a new change to make.

- [ ] **Step 3: Visual final check on the running dev server**

With the backend and frontend both running against real data, open all three pages side by side (or in quick succession) and confirm: teal appears only where it means something (an active/selected state, a status pill, a primary chart series, a primary-action button) — nowhere as a plain background fill with no such meaning. This is a judgment call, not a grep — the two grep steps above narrow down every candidate spot to actually look at, so this final look should be quick.

---

## Final verification (after all 17 tasks)

- [ ] **Full type-check across the whole frontend**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1`
Expected: the same 15 pre-existing, unrelated errors documented in this session's earlier audit (map page, alerts unused import, monitoring hooks, profile, reports charts) — zero *new* errors introduced by this plan's 16 tasks.

- [ ] **Production build**

Run: `cd frontend && npx vite build`
Expected: build succeeds (this bypasses the pre-existing `tsc -b` gate in `npm run build`, matching how this session verified earlier frontend work).

- [ ] **Manual pass against the real running dev server**

Start the backend (`cd backend && ./venv/Scripts/python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000`) and frontend (`cd frontend && npm run dev`) against real data, then walk all three pages: `/clips` (day grouping, Sheet playback), `/alerts` (all three tabs, master-detail selection, review actions, mobile back button), `/reports` (Card containers, SegmentedControl range picker, SectionHeader groupings) — confirm nothing regressed and the color palette (teal accent, semantic severity colors) reads exactly as it did before this plan, per the Global Constraints.
