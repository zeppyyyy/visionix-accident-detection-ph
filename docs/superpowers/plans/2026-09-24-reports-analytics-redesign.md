# Reports & Analytics Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Reports & Analytics page as one scrolling report — plain-language headline, equal-height card grids on one spacing scale, direct-labelled interactive SVG charts, honest comparisons only, working CSV + print export, and real loading/empty/error states.

**Architecture:** New small components and pure helpers are added **alongside** the old ones (new file names, so every commit type-checks); the final integration task swaps `ReportsPage.tsx`, rewrites the header, removes the fake-baseline fields from the data hook, and deletes the superseded old components. Pure logic (chart math, headline text, CSV) lives in `pages/reports/lib/` with no React/DOM imports so it can be exercised by a throwaway Node script.

**Tech Stack:** React 19, TypeScript (erasable syntax only), Vite 8, Tailwind CSS v3, hand-rolled SVG. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-09-24-reports-analytics-redesign-design.md` (read it first; it was amended during planning — see "Plan deviations" below).

## Global Constraints

- **No backend / API changes.** `frontend/src/api/reports.ts` is not modified.
- **No new npm dependencies; no chart library.** Hand-rolled SVG only. `package.json` must not change.
- **No color-palette change**: teal `#008080` stays the one accent. Chart colors follow the rules in `lib/palette.ts` (Task 1): teal = emphasized series/interaction, grays = axes/previous/text, red/amber/green (`#EF4444` / `#F59E0B` / `#059669`) = **status meaning only**. Colors sent by the API (`ZonePoint.color`, `DistPoint.fill`) are ignored.
- **No other pages touched.** Only files under `frontend/src/pages/reports/`, plus the new `frontend/src/components/ui/InfoTip.tsx` and an appended `@media print` block in `frontend/src/index.css`.
- **Spacing scale (one scale everywhere):** 32px between sections (`space-y-8`), 16px between cards (`gap-4`), 20px padding inside every card (`p-5`). No `p-3`/`p-4` on report cards.
- **Equal heights by construction:** every card is a direct grid child with `h-full` (via `ReportCard`); no `col-span` wrapper `<div>`s around cards.
- **Only real comparisons:** a change badge is shown only when the API supplies a previous-period value. No hardcoded baselines.
- **`tsconfig.app.json` has `noUnusedLocals`/`noUnusedParameters`/`erasableSyntaxOnly`/`verbatimModuleSyntax`:** use `import type` for types; no enums, no constructor parameter properties.
- **Baseline for `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -c "error TS"` is 13** (all pre-existing, none under `pages/reports/` except 2 in `DetectionMetricsPanel.tsx`). Every task must leave the count at 13 (Task 11 deletes `DetectionMetricsPanel.tsx`, so afterwards it is 11). No error may appear in any new/changed file.
- **No frontend test runner exists and none is added.** Pure helpers are checked with a throwaway script (`node --experimental-strip-types`, Node ≥ 22.6 — this repo has 22.16), never committed. Visual/interactive behavior cannot be verified without a browser here → mark `IMPLEMENTED_NOT_VERIFIED` and hand to the user for a manual pass.
- Frontend dev server is already running on `http://localhost:5173` — never start/stop it; use `curl` on `/src/...` module URLs (Vite transforms on request) as the compile check for files not yet imported.

## Plan deviations from the spec (rulings made while planning)

1. **Overview 4th card is "Unresolved", not "Avg Response Time"** — backend shows incident "response" and performance "avg response" are the same metric (`reviewed_at − detected_at`); it appears once as "Avg Review Time". (Spec already amended.)
2. **Page uses normal document flow inside `AppShell`'s scrolling `<main>`** instead of the old `fixed top-[6rem] left-[5rem] ...` box (it ignored the mobile bottom nav and blocks printing). (Spec already amended.)
3. **Row heights are `auto` + grid stretch, not fixed per-section heights** — fixed heights risk clipping chart content; equal heights come from stretch, with list cards capping their own `max-h` and scrolling internally. (Spec wording "fixed row height" is superseded by this.)
4. **The hook keeps its deprecated fields until Task 11** (`avgResponseMin`, `responseGood`, `uptimeDelta`, `pendingCount`) so the old `KpiStrip` keeps compiling in the meantime; Task 11 deletes them together with the old components.

## File Structure

Create (all under `frontend/src/`):
- `pages/reports/lib/palette.ts` — chart color tokens
- `pages/reports/lib/chartMath.ts` — pure: `smoothPath`, `scalePoints`, `niceTicks`, `nearestIndex`, `evenLabelIndexes`, `lineSegments`, `bucketLowerBound`
- `pages/reports/lib/format.ts` — pure: `plural`, `signed`, `formatMinutes`, `diff`
- `pages/reports/lib/headline.ts` — pure: `buildHeadline`
- `pages/reports/lib/exportCsv.ts` — pure: `csvCell`, `buildReportCsv`, `csvFilename`
- `pages/reports/lib/download.ts` — DOM: `downloadCsv`
- `pages/reports/hooks/useChartHover.ts`
- `components/ui/InfoTip.tsx`
- `pages/reports/components/`: `ReportCard.tsx` (exports `ReportCard`, `CardTitle`, `EmptyChart`), `ReportSection.tsx`, `ChartTooltip.tsx`, `ChangeBadge.tsx` (exports `ChangeBadge`, `MiniDelta`), `HeadlineSummary.tsx`, `OverviewKpis.tsx`, `IncidentTrendChart.tsx`, `SeverityBar.tsx`, `AiMetricCard.tsx`, `PrecisionChart.tsx`, `ReviewTimeChart.tsx`, `ZoneBars.tsx`, `ResponseTimes.tsx`, `CameraHealth.tsx`, `IncidentList.tsx`, `ExportMenu.tsx`, `ReportsSkeleton.tsx`

Modify: `pages/reports/hooks/useReportsData.ts` (Task 3, cleaned in Task 11), `pages/reports/ReportsPage.tsx` (Task 11), `pages/reports/components/ReportsHeader.tsx` (Task 11), `index.css` (Task 10, print block).

Delete in Task 11: `KpiCard.tsx`, `KpiStrip.tsx`, `TrendChart.tsx`, `SeverityDonut.tsx`, `DetectionMetricsPanel.tsx`, `ZoneBarChart.tsx`, `ResponseDistChart.tsx`, `CameraTable.tsx`, `IncidentLog.tsx`. Keep `ClipModal.tsx` and `data.ts`.

Before Task 1, create the branch: `git checkout -b reports-redesign` (from `master`).

---

### Task 1: Pure chart helpers — palette, chartMath, format

**Files:**
- Create: `frontend/src/pages/reports/lib/palette.ts`
- Create: `frontend/src/pages/reports/lib/chartMath.ts`
- Create: `frontend/src/pages/reports/lib/format.ts`

**Interfaces:**
- Produces (used by every later chart task): `PALETTE`; `Pt`, `Box`, `smoothPath(pts)`, `scalePoints(values, box, max, count?)`, `niceTicks(max, intervals?)`, `nearestIndex(xs, x)`, `evenLabelIndexes(count, max?)`, `lineSegments(values, toPt)`, `bucketLowerBound(label)`; `plural(n, one, many?)`, `signed(n, digits?)`, `formatMinutes(min)`, `diff(cur, prev, digits?)`.

- [ ] **Step 1: Write `palette.ts`**

```ts
// frontend/src/pages/reports/lib/palette.ts
// Teal = the one emphasized series / interaction. Grays = axes, gridlines, previous period, text.
// Red / amber / green = status meaning ONLY (severity, camera status, over/under target, good/bad change).
export const PALETTE = {
  accent: '#008080',
  prev:   '#D1D5DB',
  grid:   '#F3F4F6',
  axis:   '#E5E7EB',
  label:  '#9CA3AF',
  ink:    '#111827',
  good:   '#059669',
  warn:   '#F59E0B',
  bad:    '#EF4444',
} as const
```

- [ ] **Step 2: Write `chartMath.ts`**

```ts
// frontend/src/pages/reports/lib/chartMath.ts
// Pure helpers — no React / DOM imports so they can be exercised from a plain Node script.

export interface Pt  { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

/** Smooth cubic path through points. */
export const smoothPath = (pts: Pt[]): string =>
  pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cx   = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cx},${prev.y.toFixed(1)} ${cx},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }, '')

/**
 * Map values to points inside `box`. `count` spreads x by that many slots (defaults to
 * values.length) so a shorter series can be aligned to a longer one index-for-index.
 */
export const scalePoints = (
  values: number[], box: Box, max: number, count: number = values.length,
): Pt[] =>
  values.map((v, i) => ({
    x: box.x + (count > 1 ? (i / (count - 1)) * box.w : box.w / 2),
    y: box.y + box.h - (Math.min(Math.max(v, 0), max) / (max > 0 ? max : 1)) * box.h,
  }))

const STEPS = [1, 2, 3, 4, 5, 6, 8, 10]

/** Round-number axis ticks from 0 up to at least `max`: e.g. 6 → [0,2,4,6], 7 → [0,3,6,9]. */
export const niceTicks = (max: number, intervals = 3): number[] => {
  const top = Math.max(1, Math.ceil(max))
  if (top <= intervals) return Array.from({ length: top + 1 }, (_, i) => i)
  const rough = top / intervals
  const pow   = Math.pow(10, Math.floor(Math.log10(rough)))
  const step  = (STEPS.find((s) => s * pow >= rough) ?? 10) * pow
  return Array.from({ length: intervals + 1 }, (_, i) => i * step)
}

/** Index of the x in `xs` closest to `x`. */
export const nearestIndex = (xs: number[], x: number): number => {
  let best = 0
  for (let i = 1; i < xs.length; i++) {
    if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i
  }
  return best
}

/** Which of `count` x-axis labels to show (at most ~`max`), always including first and last. */
export const evenLabelIndexes = (count: number, max = 6): number[] => {
  if (count <= max) return Array.from({ length: count }, (_, i) => i)
  const step = Math.ceil((count - 1) / (max - 1))
  const out: number[] = []
  for (let i = 0; i < count; i += step) out.push(i)
  const last = out[out.length - 1]
  if (last !== count - 1) {
    if (count - 1 - last < step * 0.6) out[out.length - 1] = count - 1
    else out.push(count - 1)
  }
  return out
}

/** Split a series with null gaps into continuous runs of points. */
export const lineSegments = (
  values: (number | null)[], toPt: (v: number, i: number) => Pt,
): Pt[][] => {
  const segs: Pt[][] = []
  let cur: Pt[] = []
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) { segs.push(cur); cur = [] }
    } else {
      cur.push(toPt(v, i))
    }
  })
  if (cur.length) segs.push(cur)
  return segs
}

/** Lower bound in minutes of a backend bucket label: "< 5m"→0, "5–10m"→5, "10–15m"→10, "15+ m"→15. */
export const bucketLowerBound = (label: string): number =>
  label.trim().startsWith('<') ? 0 : parseFloat(label) || 0
```

- [ ] **Step 3: Write `format.ts`**

```ts
// frontend/src/pages/reports/lib/format.ts
// Pure helpers — no React / DOM imports.

export const plural = (n: number, one: string, many: string = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`

/** "+3", "−2" (real minus sign), "0". */
export const signed = (n: number, digits = 0): string =>
  `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}${Math.abs(n).toFixed(digits)}`

/** 0.5 → "30s", 1.26 → "1.3m", null → null. */
export const formatMinutes = (min: number | null): string | null =>
  min == null ? null : min < 1 ? `${Math.round(min * 60)}s` : `${min.toFixed(1)}m`

/** cur − prev rounded to `digits`, or null when either side is missing. */
export const diff = (cur: number | null, prev: number | null, digits = 1): number | null =>
  cur == null || prev == null ? null : +(cur - prev).toFixed(digits)
```

- [ ] **Step 4: Verify with a throwaway script (do NOT commit it)**

Create `/d/tmp/reports-checks/check-chartmath.mts`:

```ts
import assert from 'node:assert/strict'
import * as m from 'file:///D:/ResQ/frontend/src/pages/reports/lib/chartMath.ts'
import * as f from 'file:///D:/ResQ/frontend/src/pages/reports/lib/format.ts'

assert.deepEqual(m.niceTicks(0), [0, 1])
assert.deepEqual(m.niceTicks(2), [0, 1, 2])
assert.deepEqual(m.niceTicks(2.4), [0, 1, 2, 3])
assert.deepEqual(m.niceTicks(6), [0, 2, 4, 6])
assert.deepEqual(m.niceTicks(7), [0, 3, 6, 9])
assert.deepEqual(m.niceTicks(10), [0, 4, 8, 12])
assert.deepEqual(m.niceTicks(100), [0, 40, 80, 120])

assert.deepEqual(m.scalePoints([0, 10], { x: 0, y: 0, w: 100, h: 50 }, 10), [{ x: 0, y: 50 }, { x: 100, y: 0 }])
assert.deepEqual(m.scalePoints([5], { x: 0, y: 0, w: 100, h: 50 }, 10), [{ x: 50, y: 25 }])
// shorter series aligned to a longer one
assert.equal(m.scalePoints([0, 10], { x: 0, y: 0, w: 100, h: 50 }, 10, 5)[1].x, 25)

assert.equal(m.nearestIndex([0, 50, 100], 60), 1)
assert.equal(m.nearestIndex([0, 50, 100], 90), 2)
assert.deepEqual(m.evenLabelIndexes(5), [0, 1, 2, 3, 4])
assert.deepEqual(m.evenLabelIndexes(30), [0, 6, 12, 18, 24, 29])
assert.deepEqual(m.evenLabelIndexes(7), [0, 2, 4, 6])

const segs = m.lineSegments([1, null, 2, 3], (v, i) => ({ x: i, y: v }))
assert.equal(segs.length, 2); assert.equal(segs[0].length, 1); assert.equal(segs[1].length, 2)

assert.equal(m.bucketLowerBound('< 5m'), 0)
assert.equal(m.bucketLowerBound('5\u201310m'), 5)
assert.equal(m.bucketLowerBound('10\u201315m'), 10)
assert.equal(m.bucketLowerBound('15+ m'), 15)

assert.equal(m.smoothPath([{ x: 0, y: 0 }, { x: 10, y: 10 }]), 'M 0.0,0.0 C 5.0,0.0 5.0,10.0 10.0,10.0')

assert.equal(f.plural(1, 'incident'), '1 incident'); assert.equal(f.plural(2, 'incident'), '2 incidents')
assert.equal(f.signed(3), '+3'); assert.equal(f.signed(-2), '\u22122'); assert.equal(f.signed(0), '0')
assert.equal(f.formatMinutes(0.5), '30s'); assert.equal(f.formatMinutes(1.26), '1.3m'); assert.equal(f.formatMinutes(null), null)
assert.equal(f.diff(90, 88.5), 1.5); assert.equal(f.diff(null, 1), null); assert.equal(f.diff(1, null), null)
console.log('chartMath + format OK')
```

Run: `mkdir -p /d/tmp/reports-checks && cd /d/ResQ/frontend && node --experimental-strip-types /d/tmp/reports-checks/check-chartmath.mts`
Expected: prints `chartMath + format OK` (an "ExperimentalWarning" line is fine). Any AssertionError is a real bug — fix the source, not the assertion, unless the assertion itself is arithmetically wrong (recheck by hand first).

- [ ] **Step 5: Type-check**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "pages/reports/lib/"`
Expected: no output. Also `... | grep -c "error TS"` → `13`.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/reports/lib/palette.ts frontend/src/pages/reports/lib/chartMath.ts frontend/src/pages/reports/lib/format.ts
git commit -m "feat(reports): add pure chart-math, format and palette helpers"
```

---

### Task 2: Pure headline + CSV helpers

**Files:**
- Create: `frontend/src/pages/reports/lib/headline.ts`
- Create: `frontend/src/pages/reports/lib/exportCsv.ts`
- Create: `frontend/src/pages/reports/lib/download.ts`

**Interfaces:**
- Consumes: `plural` from `./format.ts` (Task 1).
- Produces: `HeadlineInput`, `buildHeadline(h)`; `CsvIncident`, `CsvInput`, `csvCell(v)`, `buildReportCsv(i)`, `csvFilename(range, now)`; `downloadCsv(filename, csv)`.

- [ ] **Step 1: Write `headline.ts`**

```ts
// frontend/src/pages/reports/lib/headline.ts
import { plural } from './format.ts'

export interface HeadlineInput {
  range:         '7D' | '30D' | '90D'
  total:         number
  /** this period minus previous period; null when there is no previous-period data */
  totalDelta:    number | null
  /** percent 0-100; null when there are no incidents */
  resRate:       number | null
  /** offline + degraded cameras */
  needAttention: number
  cameraCount:   number
}

const DAYS = { '7D': 7, '30D': 30, '90D': 90 } as const

export const buildHeadline = (h: HeadlineInput): string => {
  const days   = DAYS[h.range]
  const parts: string[] = []

  if (h.total === 0) {
    parts.push(`No incidents in the last ${days} days.`)
  } else {
    let cmp = ''
    if (h.totalDelta !== null) {
      cmp = h.totalDelta < 0 ? `, ${Math.abs(h.totalDelta)} fewer than the previous ${days}`
          : h.totalDelta > 0 ? `, ${h.totalDelta} more than the previous ${days}`
          : `, the same as the previous ${days}`
    }
    parts.push(`${plural(h.total, 'incident')} in the last ${days} days${cmp}.`)
    if (h.resRate !== null) parts.push(`${h.resRate}% were resolved.`)
  }

  if (h.needAttention > 0) {
    parts.push(`${plural(h.needAttention, 'camera')} ${h.needAttention === 1 ? 'needs' : 'need'} attention.`)
  } else if (h.cameraCount > 0) {
    parts.push(`All ${h.cameraCount} ${h.cameraCount === 1 ? 'camera is' : 'cameras are'} healthy.`)
  }

  return parts.join(' ')
}
```

- [ ] **Step 2: Write `exportCsv.ts`**

```ts
// frontend/src/pages/reports/lib/exportCsv.ts
// Pure — no React / DOM imports.

export interface CsvIncident {
  id:          string
  title:       string
  severity:    string
  camera:      string
  zone:        string
  date:        string
  responseMin: number
  status:      string
  plates:      string[]
}

export interface CsvInput {
  range:       string
  generatedAt: Date
  summary:     { label: string; value: string }[]
  incidents:   CsvIncident[]
}

/**
 * Quote/escape one CSV cell. String cells that start with = + - @ (or tab/CR) are prefixed with a
 * single quote so spreadsheet apps do not evaluate them as formulas (incident titles come from data).
 * Numbers are written as-is.
 */
export const csvCell = (v: string | number): string => {
  if (typeof v === 'number') return String(v)
  let s = v
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

export const buildReportCsv = (i: CsvInput): string => {
  const rows: (string | number)[][] = [
    ['Report', 'Visionix Reports & Analytics'],
    ['Period', i.range],
    ['Generated', i.generatedAt.toISOString()],
    [],
    ['Metric', 'Value'],
    ...i.summary.map((s) => [s.label, s.value]),
    [],
    ['id', 'title', 'severity', 'camera', 'zone', 'date', 'responseMin', 'status', 'plates'],
    ...i.incidents.map((n) => [
      n.id, n.title, n.severity, n.camera, n.zone, n.date, n.responseMin, n.status, n.plates.join(';'),
    ]),
  ]
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export const csvFilename = (range: string, now: Date): string =>
  `visionix-report-${range}-${now.toISOString().slice(0, 10)}.csv`
```

- [ ] **Step 3: Write `download.ts`**

```ts
// frontend/src/pages/reports/lib/download.ts
/** Save a CSV string as a file (UTF-8 with BOM so Excel reads non-ASCII correctly). */
export const downloadCsv = (filename: string, csv: string): void => {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
```

- [ ] **Step 4: Verify with a throwaway script (do NOT commit it)**

Create `/d/tmp/reports-checks/check-headline-csv.mts`:

```ts
import assert from 'node:assert/strict'
import { buildHeadline } from 'file:///D:/ResQ/frontend/src/pages/reports/lib/headline.ts'
import { csvCell, buildReportCsv, csvFilename } from 'file:///D:/ResQ/frontend/src/pages/reports/lib/exportCsv.ts'

const base = { range: '30D' as const, total: 30, totalDelta: -4, resRate: 83, needAttention: 2, cameraCount: 8 }
assert.equal(buildHeadline(base),
  '30 incidents in the last 30 days, 4 fewer than the previous 30. 83% were resolved. 2 cameras need attention.')
assert.equal(buildHeadline({ ...base, range: '7D', total: 1, totalDelta: 1, resRate: 100, needAttention: 1 }),
  '1 incident in the last 7 days, 1 more than the previous 7. 100% were resolved. 1 camera needs attention.')
assert.equal(buildHeadline({ ...base, totalDelta: null, needAttention: 0 }),
  '30 incidents in the last 30 days. 83% were resolved. All 8 cameras are healthy.')
assert.equal(buildHeadline({ ...base, totalDelta: 0, resRate: null, needAttention: 0, cameraCount: 1 }),
  '30 incidents in the last 30 days, the same as the previous 30. All 1 camera is healthy.')
assert.equal(buildHeadline({ ...base, total: 0, totalDelta: null, resRate: null, needAttention: 1 }),
  'No incidents in the last 30 days. 1 camera needs attention.')
assert.equal(buildHeadline({ ...base, needAttention: 0, cameraCount: 0 }),
  '30 incidents in the last 30 days, 4 fewer than the previous 30. 83% were resolved.')

assert.equal(csvCell('plain'), 'plain')
assert.equal(csvCell(5), '5')
assert.equal(csvCell('=1+1'), "'=1+1")
assert.equal(csvCell('+cmd'), "'+cmd")
assert.equal(csvCell('-2'), "'-2")
assert.equal(csvCell('@x'), "'@x")
assert.equal(csvCell('a,b'), '"a,b"')
assert.equal(csvCell('say "hi"'), '"say ""hi"""')
assert.equal(csvCell('@x,y'), '"\'@x,y"')
assert.equal(csvCell('line1\nline2'), '"line1\nline2"')

const csv = buildReportCsv({
  range: '30D', generatedAt: new Date('2026-09-24T10:00:00.000Z'),
  summary: [{ label: 'Total incidents', value: '30' }],
  incidents: [{ id: 'A1', title: '=HYPERLINK("x")', severity: 'critical', camera: 'cam-1', zone: 'North',
    date: '2026-09-23', responseMin: 4.5, status: 'open', plates: ['ABC123', 'XYZ9'] }],
})
const lines = csv.split('\r\n')
assert.equal(lines[0], 'Report,Visionix Reports & Analytics')
assert.equal(lines[1], 'Period,30D')
assert.equal(lines[2], 'Generated,2026-09-24T10:00:00.000Z')
assert.equal(lines[3], '')
assert.equal(lines[4], 'Metric,Value')
assert.equal(lines[5], 'Total incidents,30')
assert.equal(lines[6], '')
assert.equal(lines[7], 'id,title,severity,camera,zone,date,responseMin,status,plates')
assert.equal(lines[8], `A1,"'=HYPERLINK(""x"")",critical,cam-1,North,2026-09-23,4.5,open,ABC123;XYZ9`)
assert.equal(lines[9], '')
assert.equal(csvFilename('30D', new Date('2026-09-24T23:59:59Z')), 'visionix-report-30D-2026-09-24.csv')
console.log('headline + csv OK')
```

Run: `cd /d/ResQ/frontend && node --experimental-strip-types /d/tmp/reports-checks/check-headline-csv.mts`
Expected: `headline + csv OK`.

- [ ] **Step 5: Type-check** — `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "pages/reports/lib/"` → no output; total error count still `13`.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/reports/lib/headline.ts frontend/src/pages/reports/lib/exportCsv.ts frontend/src/pages/reports/lib/download.ts
git commit -m "feat(reports): add headline sentence and CSV export helpers"
```

---

### Task 3: Data hook — additive fields, nullable deltas, `reload`

Replace `frontend/src/pages/reports/hooks/useReportsData.ts` **entirely** with the content below. It keeps the old fields (marked deprecated) so the still-mounted old `KpiStrip` keeps compiling; Task 11 removes them.

**Files:**
- Modify: `frontend/src/pages/reports/hooks/useReportsData.ts`

**Interfaces:**
- Produces: `ReportsKpis` gains `cameraCount`, `unresolvedCount`, `unresolvedDelta`; `totalDelta`/`resRate`/`resRateDelta` become `number | null` (null = no real value); hook returns `reload: () => void`.

- [ ] **Step 1: Write the new file content**

```ts
import { useState, useEffect, useCallback } from 'react'
import {
  fetchReportsData, fetchPerformanceData,
  type ReportsData, type TimeRange, type PerformanceData,
} from '../../../api/reports'

export type { TimeRange }

export interface ReportsKpis {
  total:            number
  /** this period − previous period; null when the API returned no previous-period series */
  totalDelta:       number | null
  peakLabel:        string
  peakValue:        number
  avgUptime:        string
  cameraCount:      number
  offlineCount:     number
  degradedCount:    number
  /** percent 0-100; null when there are no incidents */
  resRate:          number | null
  resRateDelta:     number | null
  resolvedCount:    number
  unresolvedCount:  number
  unresolvedDelta:  number | null

  // ── deprecated: removed in Task 11 together with the old KpiStrip ──
  avgResponseMin:   string
  responseGood:     boolean
  uptimeDelta:      number
  pendingCount:     number
}

const EMPTY_PERF: PerformanceData = {
  truePositives: 0, falsePositives: 0, pending: 0, totalDetections: 0,
  precision: null, f1Score: null, recallEst: null, falseAlarmRate: null,
  avgResponseMin: null, prevPrecision: null, prevF1Score: null,
  prevRecallEst: null, prevFalseAlarmRate: null,
  precisionTrend: [], responseTimeTrend: [],
}

const EMPTY_DATA: ReportsData = {
  incidents:    [],
  cameras:      [],
  trend:        [],
  prevTrend:    [],
  severity:     { critical: 0, warning: 0, resolved: 0 },
  prevSeverity: { critical: 0, warning: 0, resolved: 0 },
  zones:        [],
  responseDist: [],
}

function computeKpis(data: ReportsData): ReportsKpis {
  const trend      = data.trend
  const total      = trend.reduce((s, d) => s + d.value, 0)
  const hasPrev    = data.prevTrend.length > 0
  const prevTotal  = data.prevTrend.reduce((s, d) => s + d.value, 0)

  const avgUptime  = data.cameras.length > 0
    ? data.cameras.reduce((s, c) => s + c.uptime, 0) / data.cameras.length
    : 0

  const peakIdx = trend.length > 0
    ? trend.reduce((m, d, i, a) => (d.value > a[m].value ? i : m), 0)
    : 0

  const sev          = data.severity
  const prevSev      = data.prevSeverity
  const sevTotal     = sev.critical + sev.warning + sev.resolved
  const prevSevTotal = prevSev.critical + prevSev.warning + prevSev.resolved
  const resRate      = sevTotal > 0 ? Math.round((sev.resolved / sevTotal) * 100) : null
  const prevResRate  = prevSevTotal > 0 ? Math.round((prevSev.resolved / prevSevTotal) * 100) : null
  const unresolved     = sev.critical + sev.warning
  const prevUnresolved = prevSev.critical + prevSev.warning

  // deprecated values — same (fake-baseline) logic as before, deleted in Task 11
  const responseMins = data.incidents.filter((i) => i.responseMin > 0).map((i) => i.responseMin)
  const avgResponse  = responseMins.length > 0
    ? responseMins.reduce((s, v) => s + v, 0) / responseMins.length
    : 0

  return {
    total,
    totalDelta:      hasPrev ? total - prevTotal : null,
    peakLabel:       trend[peakIdx]?.label ?? '—',
    peakValue:       trend[peakIdx]?.value ?? 0,
    avgUptime:       avgUptime.toFixed(1),
    cameraCount:     data.cameras.length,
    offlineCount:    data.cameras.filter((c) => c.status === 'offline').length,
    degradedCount:   data.cameras.filter((c) => c.status === 'degraded').length,
    resRate,
    resRateDelta:    resRate !== null && prevResRate !== null ? resRate - prevResRate : null,
    resolvedCount:   sev.resolved,
    unresolvedCount: unresolved,
    unresolvedDelta: prevSevTotal > 0 ? unresolved - prevUnresolved : null,

    avgResponseMin:  avgResponse.toFixed(1),
    responseGood:    avgResponse < 10.0,
    uptimeDelta:     +(avgUptime - 92.0).toFixed(1),
    pendingCount:    unresolved,
  }
}

export const useReportsData = () => {
  const [range,   setRange]   = useState<TimeRange>('30D')
  const [data,    setData]    = useState<ReportsData>(EMPTY_DATA)
  const [perf,    setPerf]    = useState<PerformanceData>(EMPTY_PERF)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [nonce,   setNonce]   = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([fetchReportsData(range), fetchPerformanceData(range)])
      .then(([d, p]) => {
        if (cancelled) return
        setData(d)
        setPerf(p)
        setError(null)
      })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [range, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  return {
    range,
    setRange,
    loading,
    error,
    reload,
    kpis:         computeKpis(data),
    trend:        data.trend,
    prevTrend:    data.prevTrend,
    severity:     data.severity,
    prevSeverity: data.prevSeverity,
    responseDist: data.responseDist,
    zones:        data.zones,
    cameras:      data.cameras,
    incidents:    data.incidents,
    performance:  perf,
  }
}
```

- [ ] **Step 2: Verify the old page still compiles**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "pages/reports/"`
Expected: only the 2 pre-existing `DetectionMetricsPanel.tsx` TS6133 lines (`validPrec`, `toYRt`); none in `useReportsData.ts`, `KpiStrip.tsx`, `ReportsPage.tsx`. Total count `13`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/reports/hooks/useReportsData.ts
git commit -m "feat(reports): real-only KPI deltas, unresolved KPI fields and reload in useReportsData"
```

---

### Task 4: Shared building blocks — InfoTip, ReportCard, ReportSection, ChartTooltip, useChartHover, ChangeBadge

**Files:**
- Create: `frontend/src/components/ui/InfoTip.tsx`
- Create: `frontend/src/pages/reports/components/ReportCard.tsx`
- Create: `frontend/src/pages/reports/components/ReportSection.tsx`
- Create: `frontend/src/pages/reports/components/ChartTooltip.tsx`
- Create: `frontend/src/pages/reports/components/ChangeBadge.tsx`
- Create: `frontend/src/pages/reports/hooks/useChartHover.ts`

**Interfaces:**
- Produces: `InfoTip({label, children})`; `ReportCard({children, className?})`, `CardTitle({title, subtitle?, trailing?})`, `EmptyChart({message})`; `ReportSection({title, subtitle, children})`; `ChartTooltip({x, y, children})` (x,y in % of the chart container); `ChangeBadge({delta, lowerIsBetter?, digits?, unit?})`, `MiniDelta({delta, lowerIsBetter?})`; `useChartHover(xs, vw)` → `{ index, handlers }`.

- [ ] **Step 1: `InfoTip.tsx`**

```tsx
// frontend/src/components/ui/InfoTip.tsx
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { InfoOutlined } from '@mui/icons-material'

interface InfoTipProps {
  /** accessible name of the trigger button, e.g. "About precision" */
  label:    string
  children: ReactNode
}

/** Small "i" button that toggles a popover on click/tap/Enter. Escape or an outside press closes it. */
export const InfoTip = ({ label, children }: InfoTipProps) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const id  = useId()

  useEffect(() => {
    if (!open) return
    const onKey  = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [open])

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex h-5 w-5 items-center justify-center rounded-full text-gray-400 transition-colors
          hover:bg-gray-100 hover:text-gray-600"
      >
        <InfoOutlined style={{ fontSize: 15 }} />
      </button>
      {open && (
        <div
          id={id}
          role="tooltip"
          className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl bg-gray-900 p-3 text-xs
            leading-relaxed text-white shadow-lg"
        >
          {children}
        </div>
      )}
    </span>
  )
}

export default InfoTip
```

- [ ] **Step 2: `ReportCard.tsx`**

```tsx
// frontend/src/pages/reports/components/ReportCard.tsx
import type { ReactNode } from 'react'
import { Card } from '../../../components/ui/Card'

/** Every report card: 20px padding, fills its grid cell (h-full) so a row's cards are equal height. */
export const ReportCard = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <Card padded={false} className={`p-5 h-full flex flex-col print-avoid-break card-enter ${className}`}>
    {children}
  </Card>
)

export const CardTitle = ({
  title, subtitle, trailing,
}: { title: string; subtitle?: string; trailing?: ReactNode }) => (
  <div className="mb-4 flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
    {trailing && <div className="shrink-0">{trailing}</div>}
  </div>
)

export const EmptyChart = ({ message }: { message: string }) => (
  <div className="flex min-h-[8rem] flex-1 items-center justify-center px-4 text-center text-sm text-gray-400">
    {message}
  </div>
)
```

- [ ] **Step 3: `ReportSection.tsx`**

```tsx
// frontend/src/pages/reports/components/ReportSection.tsx
import type { ReactNode } from 'react'

export const ReportSection = ({
  title, subtitle, children,
}: { title: string; subtitle: string; children: ReactNode }) => (
  <section aria-label={title}>
    <div className="mb-3 px-1">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{title}</h2>
      <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>
    </div>
    {children}
  </section>
)
```

- [ ] **Step 4: `ChartTooltip.tsx`**

```tsx
// frontend/src/pages/reports/components/ChartTooltip.tsx
import type { ReactNode } from 'react'

/** Positioned by percentage inside a `relative` chart container (x, y = % of its width/height). */
export const ChartTooltip = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <div
    role="status"
    className="pointer-events-none absolute z-10 -mt-2 -translate-x-1/2 -translate-y-full whitespace-nowrap
      rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] leading-tight text-white shadow-lg"
    style={{ left: `${Math.min(92, Math.max(8, x))}%`, top: `${y}%` }}
  >
    {children}
  </div>
)
```

- [ ] **Step 5: `ChangeBadge.tsx`**

```tsx
// frontend/src/pages/reports/components/ChangeBadge.tsx
interface ChangeProps {
  /** current − previous; null hides the badge (no real previous value) */
  delta:         number | null
  lowerIsBetter?: boolean
  digits?:       number
  unit?:         string
}

/** Pill showing the change vs the previous period. Direction is an arrow AND colour, never colour alone. */
export const ChangeBadge = ({ delta, lowerIsBetter = false, digits = 0, unit = '' }: ChangeProps) => {
  if (delta === null) return null
  const shown = +delta.toFixed(digits)
  if (shown === 0) {
    return <span className="text-[11px] font-medium text-gray-400">No change vs previous</span>
  }
  const good = lowerIsBetter ? shown < 0 : shown > 0
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        good ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
      }`}
      aria-label={`${good ? 'Improved' : 'Worse'} by ${Math.abs(shown).toFixed(digits)}${unit} versus the previous period`}
    >
      <span aria-hidden="true">{shown > 0 ? '\u2191' : '\u2193'}</span>
      {Math.abs(shown).toFixed(digits)}{unit}
      <span className="font-medium opacity-80">vs previous</span>
    </span>
  )
}

/** Compact inline change for list rows: "↑2" / "↓1", colour by good/bad, nothing when unchanged/unknown. */
export const MiniDelta = ({ delta, lowerIsBetter = false }: { delta: number | null; lowerIsBetter?: boolean }) => {
  if (delta === null || delta === 0) return null
  const good = lowerIsBetter ? delta < 0 : delta > 0
  return (
    <span className={`text-[11px] font-semibold tabular-nums ${good ? 'text-emerald-600' : 'text-red-500'}`}>
      <span aria-hidden="true">{delta > 0 ? '\u2191' : '\u2193'}</span>
      {Math.abs(delta)}
      <span className="sr-only">{good ? ' better' : ' worse'} than previous period</span>
    </span>
  )
}
```

- [ ] **Step 6: `useChartHover.ts`**

```ts
// frontend/src/pages/reports/hooks/useChartHover.ts
import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { nearestIndex } from '../lib/chartMath'

/**
 * Hover / touch / keyboard (←/→, Esc) readout for an SVG chart. `xs` are the data points' x
 * positions in the chart's viewBox coordinates; `vw` is the viewBox width.
 */
export const useChartHover = (xs: number[], vw: number) => {
  const [index, setIndex] = useState<number | null>(null)

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width === 0 || xs.length === 0) return
    setIndex(nearestIndex(xs, ((e.clientX - rect.left) / rect.width) * vw))
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (xs.length === 0) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setIndex((i) => Math.min((i ?? -1) + 1, xs.length - 1))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setIndex((i) => Math.max((i ?? xs.length) - 1, 0))
    } else if (e.key === 'Escape') {
      setIndex(null)
    }
  }

  const clear = () => setIndex(null)

  return {
    index: index !== null && index < xs.length ? index : null,
    handlers: {
      onPointerMove,
      onPointerDown: onPointerMove,
      onPointerLeave: clear,
      onBlur: clear,
      onKeyDown,
    },
  }
}
```

- [ ] **Step 7: Type-check + module transforms**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "components/ui/InfoTip|pages/reports/(components/(ReportCard|ReportSection|ChartTooltip|ChangeBadge)|hooks/useChartHover)"` → no output; `grep -c "error TS"` → `13`.
Then for each new path `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173/src/<path>` (e.g. `/src/components/ui/InfoTip.tsx`) → `200`, and skim one body for a Vite error overlay.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/ui/InfoTip.tsx frontend/src/pages/reports/components/ReportCard.tsx frontend/src/pages/reports/components/ReportSection.tsx frontend/src/pages/reports/components/ChartTooltip.tsx frontend/src/pages/reports/components/ChangeBadge.tsx frontend/src/pages/reports/hooks/useChartHover.ts
git commit -m "feat(reports): add shared report building blocks (ReportCard, InfoTip, tooltip, change badge, hover hook)"
```

---

### Task 5: Headline + Overview KPI cards

**Files:**
- Create: `frontend/src/pages/reports/components/HeadlineSummary.tsx`
- Create: `frontend/src/pages/reports/components/OverviewKpis.tsx`

**Interfaces:**
- Consumes: `ReportsKpis` (Task 3), `ReportCard`, `ChangeBadge`, `PALETTE`, `smoothPath`, `scalePoints`.
- Produces: `HeadlineSummary({text})`; `OverviewKpis({kpis, trend})` — a 4-card grid.

- [ ] **Step 1: `HeadlineSummary.tsx`**

```tsx
// frontend/src/pages/reports/components/HeadlineSummary.tsx
export const HeadlineSummary = ({ text }: { text: string }) => (
  <p className="card-enter max-w-3xl px-1 text-lg font-medium leading-snug text-gray-800 sm:text-xl">
    {text}
  </p>
)
```

- [ ] **Step 2: `OverviewKpis.tsx`**

```tsx
// frontend/src/pages/reports/components/OverviewKpis.tsx
import type { ReactNode } from 'react'
import type { DayPoint } from '../data'
import type { ReportsKpis } from '../hooks/useReportsData'
import { ReportCard } from './ReportCard'
import { ChangeBadge } from './ChangeBadge'
import { PALETTE } from '../lib/palette'
import { smoothPath, scalePoints } from '../lib/chartMath'

const Sparkline = ({ values }: { values: number[] }) => {
  if (values.length < 2) return null
  const VW = 160
  const VH = 32
  const pts  = scalePoints(values, { x: 4, y: 5, w: VW - 8, h: VH - 10 }, Math.max(...values, 1))
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="h-auto w-full" role="img" aria-label="Daily incident counts">
      <path d={smoothPath(pts)} fill="none" stroke={PALETTE.accent} strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="3.5" fill={PALETTE.accent} />
    </svg>
  )
}

const ProgressRing = ({ pct, label }: { pct: number; label: string }) => {
  const R = 18
  const C = 2 * Math.PI * R
  const p = Math.min(Math.max(pct, 0), 100)
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" role="img" aria-label={label}>
      <circle cx="24" cy="24" r={R} fill="none" stroke={PALETTE.axis} strokeWidth="5" />
      <circle cx="24" cy="24" r={R} fill="none" stroke={PALETTE.accent} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${(C * p) / 100} ${C}`} transform="rotate(-90 24 24)" />
    </svg>
  )
}

const SlimBar = ({ pct, color }: { pct: number; color: string }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
    <div className="h-full rounded-full"
      style={{ width: `${Math.min(Math.max(pct, 0), 100)}%`, backgroundColor: color }} />
  </div>
)

interface TileProps {
  label:   string
  value:   string | number
  badge?:  ReactNode
  aside?:  ReactNode
  footer?: ReactNode
  note?:   string
  delay:   number
}

const KpiTile = ({ label, value, badge, aside, footer, note, delay }: TileProps) => (
  <ReportCard className={`gap-3 anim-delay-${delay}`}>
    <div className="flex items-start justify-between gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{label}</span>
      {badge}
    </div>
    <div className="flex items-end justify-between gap-3">
      <span className="text-4xl font-semibold leading-none tracking-tight text-gray-900 tabular-nums">{value}</span>
      {aside}
    </div>
    <div className="mt-auto flex h-10 items-end">{footer}</div>
    <p className="min-h-[1rem] text-xs text-gray-500">{note}</p>
  </ReportCard>
)

const uptimeColor = (u: number) => (u >= 95 ? PALETTE.good : u > 70 ? PALETTE.warn : PALETTE.bad)

interface Props {
  kpis:  ReportsKpis
  trend: DayPoint[]
}

export const OverviewKpis = ({ kpis, trend }: Props) => {
  const uptime          = kpis.cameraCount > 0 ? parseFloat(kpis.avgUptime) : null
  const unresolvedShare = kpis.total > 0 ? (kpis.unresolvedCount / kpis.total) * 100 : 0

  return (
    <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiTile
        delay={0}
        label="Total incidents"
        value={kpis.total}
        badge={<ChangeBadge delta={kpis.totalDelta} lowerIsBetter />}
        footer={<Sparkline values={trend.map((d) => d.value)} />}
        note={kpis.total > 0 ? `Peak: ${kpis.peakValue} · ${kpis.peakLabel}` : 'No incidents in this period'}
      />
      <KpiTile
        delay={1}
        label="Resolution rate"
        value={kpis.resRate !== null ? `${kpis.resRate}%` : '\u2014'}
        badge={<ChangeBadge delta={kpis.resRateDelta} unit="%" />}
        aside={kpis.resRate !== null
          ? <ProgressRing pct={kpis.resRate} label={`${kpis.resRate}% of incidents resolved`} />
          : undefined}
        note={`${kpis.resolvedCount} resolved · ${kpis.unresolvedCount} unresolved`}
      />
      <KpiTile
        delay={2}
        label="Camera uptime"
        value={uptime !== null ? `${kpis.avgUptime}%` : '\u2014'}
        footer={uptime !== null ? <SlimBar pct={uptime} color={uptimeColor(uptime)} /> : undefined}
        note={kpis.cameraCount > 0
          ? `${kpis.offlineCount} offline · ${kpis.degradedCount} degraded`
          : 'No cameras registered'}
      />
      <KpiTile
        delay={3}
        label="Unresolved"
        value={kpis.unresolvedCount}
        badge={<ChangeBadge delta={kpis.unresolvedDelta} lowerIsBetter />}
        footer={kpis.total > 0
          ? <SlimBar pct={unresolvedShare} color={kpis.unresolvedCount > 0 ? PALETTE.warn : PALETTE.axis} />
          : undefined}
        note={kpis.total > 0
          ? `${Math.round(unresolvedShare)}% of incidents still open (critical + warning)`
          : 'Nothing awaiting resolution'}
      />
    </div>
  )
}

export default OverviewKpis
```

- [ ] **Step 3: Verify** — `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "reports/components/(HeadlineSummary|OverviewKpis)"` → no output; total `13`; `curl` both `/src/pages/reports/components/HeadlineSummary.tsx` and `OverviewKpis.tsx` → `200`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/reports/components/HeadlineSummary.tsx frontend/src/pages/reports/components/OverviewKpis.tsx
git commit -m "feat(reports): add headline summary and Overview KPI cards"
```

---

### Task 6: Incident trends — line chart with hover, severity bar

**Files:**
- Create: `frontend/src/pages/reports/components/IncidentTrendChart.tsx`
- Create: `frontend/src/pages/reports/components/SeverityBar.tsx`

**Interfaces:**
- Consumes: `ReportCard`, `CardTitle`, `EmptyChart`, `ChartTooltip`, `useChartHover`, `PALETTE`, chartMath, `plural`, `MiniDelta`. Existing CSS classes `.trend-line` / `.trend-area` (in `index.css`) provide the draw-in animation and need `pathLength="1"` on the line.
- Produces: `IncidentTrendChart({data, prevData, className?})`, `SeverityBar({data, prevData, className?})`.

- [ ] **Step 1: `IncidentTrendChart.tsx`**

```tsx
// frontend/src/pages/reports/components/IncidentTrendChart.tsx
import type { DayPoint } from '../data'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { smoothPath, scalePoints, niceTicks, evenLabelIndexes } from '../lib/chartMath'
import { plural } from '../lib/format'

const VW  = 640
const VH  = 240
const PAD = { l: 32, r: 16, t: 24, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

interface Props {
  data:       DayPoint[]
  prevData:   DayPoint[]
  className?: string
}

export const IncidentTrendChart = ({ data, prevData, className = '' }: Props) => {
  const values     = data.map((d) => d.value)
  const prevValues = prevData.map((d) => d.value)
  const total      = values.reduce((s, v) => s + v, 0)
  const ticks      = niceTicks(Math.max(...values, ...prevValues, 0))
  const yMax       = ticks[ticks.length - 1]
  const pts        = scalePoints(values, BOX, yMax)
  const prevPts    = scalePoints(prevValues, BOX, yMax, values.length)
  const hover      = useChartHover(pts.map((p) => p.x), VW)

  if (data.length < 2 || total === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Incidents over time" />
        <EmptyChart message="No incidents in this period" />
      </ReportCard>
    )
  }

  const peakIdx = values.indexOf(Math.max(...values))
  const peak    = pts[peakIdx]
  const line    = smoothPath(pts)
  const baseY   = BOX.y + BOX.h
  const area    = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${baseY} L ${pts[0].x.toFixed(1)},${baseY} Z`
  const i       = hover.index
  const yOf     = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Incidents over time"
        subtitle={`Peak: ${plural(values[peakIdx], 'incident')} · ${data[peakIdx].label}`}
        trailing={
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ backgroundColor: PALETTE.accent }} />
              This period
            </span>
            {prevValues.length > 0 && (
              <span className="flex items-center gap-1.5">
                <svg width="16" height="4" aria-hidden="true">
                  <line x1="0" y1="2" x2="16" y2="2" stroke={PALETTE.prev} strokeWidth="2" strokeDasharray="4 3" />
                </svg>
                Previous
              </span>
            )}
          </div>
        }
      />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label={`Incidents per day: ${total} in total, peak ${values[peakIdx]} on ${data[peakIdx].label}`}
          tabIndex={0}
          {...hover.handlers}
        >
          <defs>
            <linearGradient id="incidentFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor={PALETTE.accent} stopOpacity="0.14" />
              <stop offset="100%" stopColor={PALETTE.accent} stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}</text>
            </g>
          ))}

          {prevPts.length > 1 && (
            <path d={smoothPath(prevPts)} fill="none" stroke={PALETTE.prev} strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 4" />
          )}

          <g key={`${values.length}-${total}`}>
            <path d={area} fill="url(#incidentFill)" className="trend-area" />
            <path d={line} fill="none" stroke={PALETTE.accent} strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="trend-line" />
          </g>

          <circle cx={peak.x} cy={peak.y} r="4.5" fill="#fff" stroke={PALETTE.accent} strokeWidth="2" />
          <text x={peak.x} y={peak.y - 10} fontSize="11" fontWeight="600" fill={PALETTE.accent} textAnchor="middle">
            {values[peakIdx]}
          </text>

          {evenLabelIndexes(data.length).map((idx) => (
            <text key={idx} x={pts[idx].x} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}

          {i !== null && (
            <g>
              <line x1={pts[i].x} y1={BOX.y} x2={pts[i].x} y2={baseY} stroke={PALETTE.axis} strokeWidth="1" />
              {prevPts[i] && <circle cx={prevPts[i].x} cy={prevPts[i].y} r="3.5" fill={PALETTE.prev} />}
              <circle cx={pts[i].x} cy={pts[i].y} r="5" fill={PALETTE.accent} stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>

        {i !== null && (
          <ChartTooltip x={(pts[i].x / VW) * 100} y={(pts[i].y / VH) * 100}>
            <div className="font-semibold">{data[i].label}</div>
            <div>
              {plural(values[i], 'incident')}
              {prevValues[i] !== undefined && (
                <span className="text-gray-400"> · previous {prevValues[i]}</span>
              )}
            </div>
          </ChartTooltip>
        )}
      </div>
    </ReportCard>
  )
}

export default IncidentTrendChart
```

- [ ] **Step 2: `SeverityBar.tsx`**

```tsx
// frontend/src/pages/reports/components/SeverityBar.tsx
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { MiniDelta } from './ChangeBadge'
import { PALETTE } from '../lib/palette'
import { plural } from '../lib/format'

type Counts = { critical: number; warning: number; resolved: number }

const SEGMENTS = [
  { key: 'critical', label: 'Critical', color: PALETTE.bad,  lowerIsBetter: true  },
  { key: 'warning',  label: 'Warning',  color: PALETTE.warn, lowerIsBetter: true  },
  { key: 'resolved', label: 'Resolved', color: PALETTE.good, lowerIsBetter: false },
] as const

interface Props {
  data:       Counts
  prevData:   Counts
  className?: string
}

export const SeverityBar = ({ data, prevData, className = '' }: Props) => {
  const total     = data.critical + data.warning + data.resolved
  const prevTotal = prevData.critical + prevData.warning + prevData.resolved

  return (
    <ReportCard className={className}>
      <CardTitle
        title="By severity"
        subtitle={total > 0 ? `${plural(total, 'incident')} in this period` : undefined}
      />

      {total === 0 ? (
        <EmptyChart message="No incidents in this period" />
      ) : (
        <>
          <div
            className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={SEGMENTS.map((s) => `${s.label} ${data[s.key]}`).join(', ')}
          >
            {SEGMENTS.map((s) => data[s.key] > 0 && (
              <div
                key={s.key}
                style={{ width: `${(data[s.key] / total) * 100}%`, minWidth: 6, backgroundColor: s.color }}
              />
            ))}
          </div>

          <ul className="mt-auto space-y-3 pt-6">
            {SEGMENTS.map((s) => {
              const n     = data[s.key]
              const delta = prevTotal > 0 ? n - prevData[s.key] : null
              return (
                <li key={s.key} className="flex items-center gap-3 text-sm">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="flex-1 text-gray-700">{s.label}</span>
                  <span className="font-semibold tabular-nums text-gray-900">{n}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-gray-400">
                    {Math.round((n / total) * 100)}%
                  </span>
                  <span className="w-9 text-right">
                    <MiniDelta delta={delta} lowerIsBetter={s.lowerIsBetter} />
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </ReportCard>
  )
}

export default SeverityBar
```

- [ ] **Step 3: Verify** — `tsc | grep -E "reports/components/(IncidentTrendChart|SeverityBar)"` → no output; total `13`; `curl` both module URLs → `200`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/reports/components/IncidentTrendChart.tsx frontend/src/pages/reports/components/SeverityBar.tsx
git commit -m "feat(reports): add interactive incident trend chart and severity bar"
```

---

### Task 7: AI accuracy — metric cards + precision and review-time charts

**Files:**
- Create: `frontend/src/pages/reports/components/AiMetricCard.tsx`
- Create: `frontend/src/pages/reports/components/PrecisionChart.tsx`
- Create: `frontend/src/pages/reports/components/ReviewTimeChart.tsx`

**Interfaces:**
- Consumes: `PerfPoint` from `../../../api/reports`; `InfoTip`; `ChangeBadge`; chart helpers; `useChartHover`; `formatMinutes`.
- Produces: `AiMetricCard({label, valueText, delta, lowerIsBetter?, estimate?, info, className?})`; `PrecisionChart({data, className?})`; `ReviewTimeChart({data, className?})`.

- [ ] **Step 1: `AiMetricCard.tsx`**

```tsx
// frontend/src/pages/reports/components/AiMetricCard.tsx
import { ReportCard } from './ReportCard'
import { ChangeBadge } from './ChangeBadge'
import { InfoTip } from '../../../components/ui/InfoTip'

interface Props {
  label:          string
  /** already formatted, e.g. "92.5%"; null shows an em dash */
  valueText:      string | null
  /** current − previous (percentage points); null when no real previous value */
  delta:          number | null
  lowerIsBetter?: boolean
  /** show the small "estimate" tag */
  estimate?:      boolean
  /** popover text: what the number means and its caveats */
  info:           string
  className?:     string
}

export const AiMetricCard = ({
  label, valueText, delta, lowerIsBetter = false, estimate = false, info, className = '',
}: Props) => (
  <ReportCard className={`gap-3 ${className}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{label}</span>
        {estimate && (
          <span className="rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
            estimate
          </span>
        )}
      </div>
      <InfoTip label={`About ${label}`}>{info}</InfoTip>
    </div>
    <span className="text-4xl font-semibold leading-none tracking-tight text-gray-900 tabular-nums">
      {valueText ?? '\u2014'}
    </span>
    <div className="mt-auto min-h-[1.5rem]">
      <ChangeBadge delta={delta} lowerIsBetter={lowerIsBetter} digits={1} unit="%" />
    </div>
  </ReportCard>
)

export default AiMetricCard
```

Note: for Avg Review Time the page passes `delta={null}`, so no badge (no real baseline).

- [ ] **Step 2: `PrecisionChart.tsx`**

```tsx
// frontend/src/pages/reports/components/PrecisionChart.tsx
import type { PerfPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { smoothPath, lineSegments, evenLabelIndexes } from '../lib/chartMath'

const VW  = 640
const VH  = 220
const PAD = { l: 40, r: 44, t: 16, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

const REFERENCE = 90

interface Props {
  data:       PerfPoint[]
  className?: string
}

export const PrecisionChart = ({ data, className = '' }: Props) => {
  const xOf = (i: number) => BOX.x + (data.length > 1 ? (i / (data.length - 1)) * BOX.w : BOX.w / 2)
  const yOf = (v: number) => BOX.y + BOX.h - (v / 100) * BOX.h
  const hover = useChartHover(data.map((_, i) => xOf(i)), VW)
  const valid = data.filter((d) => d.value !== null).length

  if (data.length < 2 || valid < 2) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Precision over time" subtitle="Share of reviewed detections confirmed as real" />
        <EmptyChart message="Not enough reviewed events to plot a trend" />
      </ReportCard>
    )
  }

  const segs = lineSegments(data.map((d) => d.value), (v, i) => ({ x: xOf(i), y: yOf(v) }))
  const i    = hover.index
  const cur  = i !== null ? data[i] : null

  return (
    <ReportCard className={className}>
      <CardTitle title="Precision over time" subtitle="Share of reviewed detections confirmed as real" />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label="Precision over time, percent of reviewed detections confirmed"
          tabIndex={0}
          {...hover.handlers}
        >
          {[0, 50, 100].map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}%</text>
            </g>
          ))}

          <line x1={BOX.x} y1={yOf(REFERENCE)} x2={BOX.x + BOX.w} y2={yOf(REFERENCE)}
            stroke={PALETTE.prev} strokeWidth="1.5" strokeDasharray="5 4" />
          <text x={BOX.x + BOX.w + 6} y={yOf(REFERENCE) + 4} fontSize="11" fill={PALETTE.label}>{REFERENCE}%</text>

          {segs.map((s, si) => s.length > 1 && (
            <path key={si} d={smoothPath(s)} fill="none" stroke={PALETTE.accent} strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round" />
          ))}

          {data.map((d, idx) => d.value !== null && (
            <circle key={idx} cx={xOf(idx)} cy={yOf(d.value)} r={idx === i ? 5 : 3.5}
              fill={idx === i ? PALETTE.accent : '#fff'} stroke={PALETTE.accent} strokeWidth="2" />
          ))}

          {evenLabelIndexes(data.length).map((idx) => (
            <text key={idx} x={xOf(idx)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}

          {i !== null && (
            <line x1={xOf(i)} y1={BOX.y} x2={xOf(i)} y2={BOX.y + BOX.h} stroke={PALETTE.axis} strokeWidth="1" />
          )}
        </svg>

        {i !== null && cur && (
          <ChartTooltip
            x={(xOf(i) / VW) * 100}
            y={((cur.value !== null ? yOf(cur.value) : BOX.y + BOX.h / 2) / VH) * 100}
          >
            <div className="font-semibold">{cur.label}</div>
            <div>{cur.value !== null ? `${cur.value.toFixed(1)}% precision` : 'No reviews'}</div>
          </ChartTooltip>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-400">Dashed line marks {REFERENCE}% as a reference.</p>
    </ReportCard>
  )
}

export default PrecisionChart
```

- [ ] **Step 3: `ReviewTimeChart.tsx`**

```tsx
// frontend/src/pages/reports/components/ReviewTimeChart.tsx
import type { PerfPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { niceTicks, evenLabelIndexes } from '../lib/chartMath'
import { formatMinutes } from '../lib/format'

const VW  = 640
const VH  = 220
const PAD = { l: 40, r: 16, t: 16, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

interface Props {
  data:       PerfPoint[]
  className?: string
}

export const ReviewTimeChart = ({ data, className = '' }: Props) => {
  const n     = data.length
  const slot  = n > 0 ? BOX.w / n : BOX.w
  const barW  = Math.min(Math.max(slot * 0.6, 4), 28)
  const xMid  = (i: number) => BOX.x + slot * i + slot / 2
  const hover = useChartHover(data.map((_, i) => xMid(i)), VW)

  const validVals = data.filter((d) => d.value !== null).map((d) => d.value as number)
  if (validVals.length === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Average review time" subtitle="From AI detection to a human decision" />
        <EmptyChart message="No reviewed incidents in this period" />
      </ReportCard>
    )
  }

  const maxMin     = Math.max(...validVals)
  const useSeconds = maxMin < 1
  const conv       = (v: number) => (useSeconds ? v * 60 : v)
  const unit       = useSeconds ? 's' : 'm'
  const ticks      = niceTicks(conv(maxMin))
  const yMax       = ticks[ticks.length - 1]
  const yOf        = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h
  const i          = hover.index
  const cur        = i !== null ? data[i] : null

  return (
    <ReportCard className={className}>
      <CardTitle title="Average review time" subtitle="From AI detection to a human decision" />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label="Average review time per period"
          tabIndex={0}
          {...hover.handlers}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">
                {t}{unit}
              </text>
            </g>
          ))}

          {data.map((d, idx) => {
            if (d.value === null) return null
            const h = Math.max((conv(d.value) / yMax) * BOX.h, 2)
            return (
              <rect
                key={idx}
                x={xMid(idx) - barW / 2}
                y={BOX.y + BOX.h - h}
                width={barW}
                height={h}
                rx="3"
                fill={PALETTE.accent}
                opacity={i === null || i === idx ? 0.9 : 0.35}
              />
            )
          })}

          {evenLabelIndexes(n).map((idx) => (
            <text key={idx} x={xMid(idx)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}
        </svg>

        {i !== null && cur && (
          <ChartTooltip
            x={(xMid(i) / VW) * 100}
            y={((cur.value !== null ? yOf(conv(cur.value)) : BOX.y + BOX.h / 2) / VH) * 100}
          >
            <div className="font-semibold">{cur.label}</div>
            <div>{cur.value !== null ? formatMinutes(cur.value) : 'No reviews'}</div>
          </ChartTooltip>
        )}
      </div>
    </ReportCard>
  )
}

export default ReviewTimeChart
```

- [ ] **Step 4: Verify** — `tsc | grep -E "reports/components/(AiMetricCard|PrecisionChart|ReviewTimeChart)"` → no output; total `13`; `curl` the three module URLs → `200`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/reports/components/AiMetricCard.tsx frontend/src/pages/reports/components/PrecisionChart.tsx frontend/src/pages/reports/components/ReviewTimeChart.tsx
git commit -m "feat(reports): add AI accuracy metric cards with info popovers, precision and review-time charts"
```

---

### Task 8: Locations & cameras — zone bars, time-to-review columns, camera health

**Files:**
- Create: `frontend/src/pages/reports/components/ZoneBars.tsx`
- Create: `frontend/src/pages/reports/components/ResponseTimes.tsx`
- Create: `frontend/src/pages/reports/components/CameraHealth.tsx`

**Interfaces:**
- Consumes: `ReportCard`, `CardTitle`, `EmptyChart`, `PALETTE`, `bucketLowerBound`, `plural`; types `CameraPerf`, `CameraStatus` from `../data`, `ZonePoint`/`DistPoint` from `../../../api/reports`.
- Produces: `ZoneBars({data, className?})`, `ResponseTimes({data, className?})`, `CameraHealth({cameras, className?})`.

- [ ] **Step 1: `ZoneBars.tsx`**

```tsx
// frontend/src/pages/reports/components/ZoneBars.tsx
import type { ZonePoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { PALETTE } from '../lib/palette'
import { plural } from '../lib/format'

interface Props {
  data:       ZonePoint[]
  className?: string
}

/** Horizontal bars, sorted high → low, one colour (the API's per-zone colours are ignored on purpose). */
export const ZoneBars = ({ data, className = '' }: Props) => {
  const sorted = [...data].sort((a, b) => b.value - a.value)
  const total  = sorted.reduce((s, z) => s + z.value, 0)
  const max    = Math.max(...sorted.map((z) => z.value), 1)

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Incidents by zone"
        subtitle={total > 0 ? plural(total, 'incident') : undefined}
      />
      {total === 0 ? (
        <EmptyChart message="No incidents in this period" />
      ) : (
        <ul className="print-expand max-h-[19rem] flex-1 space-y-4 overflow-y-auto pr-1 scrollbar-thin-minimal">
          {sorted.map((z) => (
            <li key={z.name}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-gray-700">{z.name}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-gray-900">{z.value}</span>
                  <span className="ml-1.5 text-xs text-gray-400">{Math.round((z.value / total) * 100)}%</span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(z.value / max) * 100}%`, backgroundColor: PALETTE.accent }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </ReportCard>
  )
}

export default ZoneBars
```

- [ ] **Step 2: `ResponseTimes.tsx`**

```tsx
// frontend/src/pages/reports/components/ResponseTimes.tsx
import type { DistPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { PALETTE } from '../lib/palette'
import { bucketLowerBound, niceTicks } from '../lib/chartMath'
import { plural } from '../lib/format'

const VW  = 320
const VH  = 220
const PAD = { l: 28, r: 8, t: 30, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

/** Reviews slower than this are drawn amber. It is a product assumption, shown as a labelled marker. */
const TARGET_MIN = 10

interface Props {
  data:       DistPoint[]
  className?: string
}

export const ResponseTimes = ({ data, className = '' }: Props) => {
  const total = data.reduce((s, d) => s + d.count, 0)

  if (total === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Time to review" subtitle="From AI detection to a human decision" />
        <EmptyChart message="No reviewed incidents in this period" />
      </ReportCard>
    )
  }

  const ticks  = niceTicks(Math.max(...data.map((d) => d.count), 1))
  const yMax   = ticks[ticks.length - 1]
  const yOf    = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h
  const slot   = BOX.w / data.length
  const barW   = Math.min(slot * 0.6, 40)
  const xMid   = (i: number) => BOX.x + slot * i + slot / 2
  const targetIdx = data.findIndex((d) => bucketLowerBound(d.label) >= TARGET_MIN)
  const late   = data.filter((d) => bucketLowerBound(d.label) >= TARGET_MIN).reduce((s, d) => s + d.count, 0)

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Time to review"
        subtitle={`${plural(total, 'incident')} · ${Math.round((late / total) * 100)}% took ${TARGET_MIN}+ min`}
      />

      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Incidents by time to review: ${data.map((d) => `${d.label} ${d.count}`).join(', ')}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
              stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
            <text x={BOX.x - 6} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}</text>
          </g>
        ))}

        {data.map((d, i) => {
          const h    = d.count > 0 ? Math.max((d.count / yMax) * BOX.h, 3) : 0
          const over = bucketLowerBound(d.label) >= TARGET_MIN
          return (
            <g key={d.label}>
              {d.count > 0 && (
                <rect x={xMid(i) - barW / 2} y={BOX.y + BOX.h - h} width={barW} height={h} rx="3"
                  fill={over ? PALETTE.warn : PALETTE.accent} />
              )}
              <text x={xMid(i)} y={BOX.y + BOX.h - h - 6} fontSize="12" fontWeight="600" fill={PALETTE.ink}
                textAnchor="middle">
                {d.count}
              </text>
              <text x={xMid(i)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">{d.label}</text>
            </g>
          )
        })}

        {targetIdx > 0 && (
          <g>
            <line x1={BOX.x + slot * targetIdx} y1={BOX.y - 6} x2={BOX.x + slot * targetIdx} y2={BOX.y + BOX.h}
              stroke={PALETTE.label} strokeWidth="1.5" strokeDasharray="4 3" />
            <text x={BOX.x + slot * targetIdx + 4} y={BOX.y - 10} fontSize="11" fill={PALETTE.label}>
              {TARGET_MIN} min target
            </text>
          </g>
        )}
      </svg>
    </ReportCard>
  )
}

export default ResponseTimes
```

- [ ] **Step 3: `CameraHealth.tsx`**

```tsx
// frontend/src/pages/reports/components/CameraHealth.tsx
import type { CameraPerf, CameraStatus } from '../data'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { PALETTE } from '../lib/palette'

const RANK: Record<CameraStatus, number> = { offline: 0, degraded: 1, online: 2 }
const DOT:  Record<CameraStatus, string> = {
  offline:  PALETTE.bad,
  degraded: PALETTE.warn,
  online:   PALETTE.good,
}

const uptimeColor = (u: number) => (u >= 95 ? PALETTE.good : u > 70 ? PALETTE.warn : PALETTE.bad)

interface Props {
  cameras:    CameraPerf[]
  className?: string
}

/** Worst first (offline → degraded → online, then lowest uptime). Scrolls inside the card. */
export const CameraHealth = ({ cameras, className = '' }: Props) => {
  const sorted = [...cameras].sort((a, b) => RANK[a.status] - RANK[b.status] || a.uptime - b.uptime)
  const attention = cameras.filter((c) => c.status !== 'online').length

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Camera health"
        subtitle={cameras.length === 0 ? undefined
          : attention > 0 ? `${attention} of ${cameras.length} need attention` : `All ${cameras.length} healthy`}
      />
      {cameras.length === 0 ? (
        <EmptyChart message="No cameras registered" />
      ) : (
        <ul className="print-expand max-h-[19rem] flex-1 overflow-y-auto pr-1 scrollbar-thin-minimal">
          {sorted.map((c) => (
            <li key={c.name} className="flex items-center gap-3 border-b border-gray-100 py-2.5 last:border-0">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: DOT[c.status] }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">
                  {c.name}
                  <span className="sr-only"> — {c.status}</span>
                </p>
                <p className="truncate text-xs text-gray-500">{c.zone} · {c.lastEvent}</p>
              </div>
              <div className="w-24 shrink-0">
                <p className="mb-1 text-right text-xs tabular-nums text-gray-700">
                  {c.uptime > 0 ? `${c.uptime.toFixed(1)}%` : '\u2014'}
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                  <div className="h-full rounded-full"
                    style={{ width: `${Math.min(Math.max(c.uptime, 0), 100)}%`, backgroundColor: uptimeColor(c.uptime) }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ReportCard>
  )
}

export default CameraHealth
```

- [ ] **Step 4: Verify** — `tsc | grep -E "reports/components/(ZoneBars|ResponseTimes|CameraHealth)"` → no output; total `13`; `curl` the three module URLs → `200`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/reports/components/ZoneBars.tsx frontend/src/pages/reports/components/ResponseTimes.tsx frontend/src/pages/reports/components/CameraHealth.tsx
git commit -m "feat(reports): add zone bars, time-to-review columns and worst-first camera health list"
```

---

### Task 9: Incident log

**Files:**
- Create: `frontend/src/pages/reports/components/IncidentList.tsx`

**Interfaces:**
- Consumes: `IncidentRecord`, `Severity` from `../data`; existing `ClipModal({incident, onClose})`; `SegmentedControl` (with `ariaLabel`); `ReportCard`, `CardTitle`, `PALETTE`.
- Produces: `IncidentList({incidents, className?})`.

- [ ] **Step 1: `IncidentList.tsx`**

```tsx
// frontend/src/pages/reports/components/IncidentList.tsx
import { useState } from 'react'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import type { IncidentRecord, Severity } from '../data'
import { ClipModal } from './ClipModal'
import { ReportCard, CardTitle } from './ReportCard'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { PALETTE } from '../lib/palette'
import { plural } from '../lib/format'

type Filter = 'all' | Severity

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all',      label: 'All'      },
  { value: 'critical', label: 'Critical' },
  { value: 'warning',  label: 'Warning'  },
  { value: 'resolved', label: 'Resolved' },
]

const DOT: Record<Severity, string> = {
  critical: PALETTE.bad,
  warning:  PALETTE.warn,
  resolved: PALETTE.good,
}

interface Props {
  incidents:  IncidentRecord[]
  className?: string
}

export const IncidentList = ({ incidents, className = '' }: Props) => {
  const [filter,     setFilter]     = useState<Filter>('all')
  const [activeClip, setActiveClip] = useState<IncidentRecord | null>(null)

  const visible     = filter === 'all' ? incidents : incidents.filter((i) => i.severity === filter)
  const showPlates  = incidents.some((i) => i.plates.length > 0)
  const showClip    = incidents.some((i) => i.clip)

  return (
    <>
      <ReportCard className={className}>
        <CardTitle
          title="Incident log"
          subtitle={plural(incidents.length, 'incident')}
          trailing={
            <SegmentedControl
              options={FILTERS}
              value={filter}
              onChange={setFilter}
              ariaLabel="Filter by severity"
            />
          }
        />

        {visible.length === 0 ? (
          <div className="flex min-h-[8rem] flex-1 items-center justify-center text-sm text-gray-400">
            {incidents.length === 0 ? 'No incidents in this period' : 'No incidents match this filter'}
          </div>
        ) : (
          <ul className="print-expand max-h-[28rem] flex-1 overflow-y-auto pr-1 scrollbar-thin-minimal">
            {visible.map((inc) => (
              <li key={inc.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-gray-100 py-3 last:border-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: DOT[inc.severity] }} />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate text-sm font-medium text-gray-900">
                    {inc.title}
                    <span className="sr-only"> — {inc.severity}</span>
                  </p>
                  <p className="truncate text-xs text-gray-500">{inc.camera} · {inc.zone}</p>
                </div>
                <div className="w-28 shrink-0 text-xs text-gray-500">{inc.date}</div>
                <div className="w-14 shrink-0 text-right text-xs tabular-nums text-gray-700">
                  {inc.responseMin > 0 ? `${inc.responseMin.toFixed(1)}m` : '\u2014'}
                </div>
                {inc.status === 'open' && (
                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    Open
                  </span>
                )}
                {showPlates && (
                  <div className="flex w-28 shrink-0 flex-wrap gap-1">
                    {inc.plates.map((plate) => (
                      <span key={plate}
                        className="rounded border border-gray-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-gray-900">
                        {plate}
                      </span>
                    ))}
                  </div>
                )}
                {showClip && (
                  <div className="w-16 shrink-0 text-right print:hidden">
                    {inc.clip && (
                      <button
                        type="button"
                        onClick={() => setActiveClip(inc)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#008080]/10 px-2.5 py-1 text-[11px] font-semibold text-[#008080] transition-colors hover:bg-[#008080]/20"
                      >
                        <PlayArrowIcon style={{ fontSize: 13 }} />
                        Play
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ReportCard>

      {activeClip && <ClipModal incident={activeClip} onClose={() => setActiveClip(null)} />}
    </>
  )
}

export default IncidentList
```

- [ ] **Step 2: Verify** — `tsc | grep -E "reports/components/IncidentList"` → no output; total `13`; `curl /src/pages/reports/components/IncidentList.tsx` → `200`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/reports/components/IncidentList.tsx
git commit -m "feat(reports): add simplified incident log with severity filter"
```

---

### Task 10: Export menu + print stylesheet

**Files:**
- Create: `frontend/src/pages/reports/components/ExportMenu.tsx`
- Modify: `frontend/src/index.css` (append a `@media print` block at the end of the file)

**Interfaces:**
- Produces: `ExportMenu({onCsv, onPrint, disabled?})`; CSS helper classes `.print-avoid-break` and `.print-expand` (already referenced by `ReportCard`, `ZoneBars`, `CameraHealth`, `IncidentList`).

- [ ] **Step 1: `ExportMenu.tsx`**

```tsx
// frontend/src/pages/reports/components/ExportMenu.tsx
import { useEffect, useRef, useState } from 'react'
import { FileDownloadOutlined, ExpandMoreOutlined } from '@mui/icons-material'

interface Props {
  onCsv:     () => void
  onPrint:   () => void
  disabled?: boolean
}

export const ExportMenu = ({ onCsv, onPrint, disabled = false }: Props) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey  = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [open])

  const choose = (fn: () => void) => () => { setOpen(false); fn() }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-xl bg-[#008080] px-4 py-2 text-xs font-semibold text-white shadow-sm
          transition-colors hover:bg-[#006666] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FileDownloadOutlined style={{ fontSize: 15 }} />
        Export
        <ExpandMoreOutlined style={{ fontSize: 16 }} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-lg"
        >
          <button type="button" role="menuitem" onClick={choose(onCsv)}
            className="block w-full px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50">
            Download CSV
          </button>
          <button type="button" role="menuitem" onClick={choose(onPrint)}
            className="block w-full px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50">
            Print / save as PDF
          </button>
        </div>
      )}
    </div>
  )
}

export default ExportMenu
```

- [ ] **Step 2: Append to the END of `frontend/src/index.css`**

```css

/* ── Print (Reports "Print / save as PDF") ───────────────────────────── */
@media print {
  /* hide app chrome: sidebar, mobile bottom nav, top bar */
  aside, nav, header { display: none !important; }
  /* let the page flow across pages instead of scrolling inside <main> */
  main { margin: 0 !important; padding: 0 !important; overflow: visible !important; }
  main > div { padding-top: 0 !important; }
  body { background: #fff !important; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .card-enter { animation: none !important; }
  .trend-line, .trend-area { animation: none !important; }
  .print-avoid-break { break-inside: avoid; }
  /* list cards cap their height on screen; print the whole list */
  .print-expand { max-height: none !important; overflow: visible !important; }
}
```

- [ ] **Step 3: Verify** — `tsc | grep -E "reports/components/ExportMenu"` → no output; total `13`; `curl /src/pages/reports/components/ExportMenu.tsx` → `200`; `curl -s http://localhost:5173/src/index.css | grep -c "print-avoid-break"` ≥ 1 (Vite serves CSS as a JS module; the class name appears in the body).

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/reports/components/ExportMenu.tsx frontend/src/index.css
git commit -m "feat(reports): add Export menu and print stylesheet"
```

---

### Task 11: Integration — skeleton, header, page; remove old components and deprecated hook fields

This task swaps the page over to the new components, so it is one coordinated change. Do the steps in order and commit once at the end.

**Files:**
- Create: `frontend/src/pages/reports/components/ReportsSkeleton.tsx`
- Modify (replace entirely): `frontend/src/pages/reports/components/ReportsHeader.tsx`
- Modify (replace entirely): `frontend/src/pages/reports/ReportsPage.tsx`
- Modify: `frontend/src/pages/reports/hooks/useReportsData.ts` (remove deprecated fields)
- Delete: `KpiCard.tsx`, `KpiStrip.tsx`, `TrendChart.tsx`, `SeverityDonut.tsx`, `DetectionMetricsPanel.tsx`, `ZoneBarChart.tsx`, `ResponseDistChart.tsx`, `CameraTable.tsx`, `IncidentLog.tsx` (all in `frontend/src/pages/reports/components/`)

- [ ] **Step 1: Create `ReportsSkeleton.tsx`**

```tsx
// frontend/src/pages/reports/components/ReportsSkeleton.tsx
// Same grids and rough card sizes as the real page, so nothing jumps when data arrives.
const Block = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-2xl border border-gray-100 bg-white ${className}`} />
)

export const ReportsSkeleton = () => (
  <div className="space-y-8" role="status" aria-label="Loading report">
    <div className="h-14 max-w-3xl animate-pulse rounded-xl bg-gray-100" />
    <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <Block key={i} className="h-44" />)}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Block className="h-80 lg:col-span-8" />
      <Block className="h-80 lg:col-span-4" />
    </div>
    <div className="grid auto-rows-fr grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
      {[0, 1, 2, 3, 4].map((i) => <Block key={i} className="h-36" />)}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Block className="h-72" />
      <Block className="h-72" />
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {[0, 1, 2].map((i) => <Block key={i} className="h-80" />)}
    </div>
    <Block className="h-96" />
  </div>
)

export default ReportsSkeleton
```

- [ ] **Step 2: Replace `ReportsHeader.tsx`**

```tsx
// frontend/src/pages/reports/components/ReportsHeader.tsx
import type { TimeRange } from '../data'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { ExportMenu } from './ExportMenu'

const RANGES: TimeRange[] = ['7D', '30D', '90D']

interface Props {
  range:          TimeRange
  onRangeChange:  (r: TimeRange) => void
  onExportCsv:    () => void
  onPrint:        () => void
  exportDisabled: boolean
}

export const ReportsHeader = ({ range, onRangeChange, onExportCsv, onPrint, exportDisabled }: Props) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-2xl font-bold leading-tight text-gray-900">Reports &amp; Analytics</h1>
      <p className="mt-1 text-sm text-gray-500">Incidents, camera health and AI detection accuracy</p>
    </div>
    <div className="flex items-center gap-3 print:hidden">
      <SegmentedControl
        options={RANGES.map((r) => ({ value: r, label: r }))}
        value={range}
        onChange={onRangeChange}
        ariaLabel="Time range"
      />
      <ExportMenu onCsv={onExportCsv} onPrint={onPrint} disabled={exportDisabled} />
    </div>
  </div>
)

export default ReportsHeader
```

- [ ] **Step 3: Replace `ReportsPage.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { useReportsData } from './hooks/useReportsData'
import { ReportsHeader }     from './components/ReportsHeader'
import { ReportsSkeleton }   from './components/ReportsSkeleton'
import { ReportSection }     from './components/ReportSection'
import { HeadlineSummary }   from './components/HeadlineSummary'
import { OverviewKpis }      from './components/OverviewKpis'
import { IncidentTrendChart } from './components/IncidentTrendChart'
import { SeverityBar }       from './components/SeverityBar'
import { AiMetricCard }      from './components/AiMetricCard'
import { PrecisionChart }    from './components/PrecisionChart'
import { ReviewTimeChart }   from './components/ReviewTimeChart'
import { ZoneBars }          from './components/ZoneBars'
import { ResponseTimes }     from './components/ResponseTimes'
import { CameraHealth }      from './components/CameraHealth'
import { IncidentList }      from './components/IncidentList'
import { buildHeadline }     from './lib/headline'
import { buildReportCsv, csvFilename } from './lib/exportCsv'
import { downloadCsv }       from './lib/download'
import { diff, formatMinutes, plural } from './lib/format'

const RANGE_LABEL = { '7D': 'Last 7 days', '30D': 'Last 30 days', '90D': 'Last 90 days' } as const

const pct     = (v: number | null) => (v == null ? 'n/a' : `${v.toFixed(1)}%`)
const pctText = (v: number | null) => (v == null ? null : `${v.toFixed(1)}%`)

export const ReportsPage = () => {
  const {
    range, setRange, loading, error, reload,
    kpis, trend, prevTrend,
    severity, prevSeverity,
    responseDist,
    zones, cameras, incidents,
    performance: perf,
  } = useReportsData()

  const [everLoaded, setEverLoaded] = useState(false)
  useEffect(() => {
    if (!loading && !error) setEverLoaded(true)
  }, [loading, error])

  const headline = buildHeadline({
    range,
    total:         kpis.total,
    totalDelta:    kpis.totalDelta,
    resRate:       kpis.resRate,
    needAttention: kpis.offlineCount + kpis.degradedCount,
    cameraCount:   kpis.cameraCount,
  })

  const reviewed = perf.truePositives + perf.falsePositives

  const handleCsv = () => {
    const now = new Date()
    const csv = buildReportCsv({
      range:       RANGE_LABEL[range],
      generatedAt: now,
      summary: [
        { label: 'Total incidents',      value: String(kpis.total) },
        { label: 'Resolution rate',      value: kpis.resRate !== null ? `${kpis.resRate}%` : 'n/a' },
        { label: 'Unresolved incidents', value: String(kpis.unresolvedCount) },
        { label: 'Camera uptime',        value: kpis.cameraCount > 0 ? `${kpis.avgUptime}%` : 'n/a' },
        { label: 'Precision',            value: pct(perf.precision) },
        { label: 'F1 score (estimate)',  value: pct(perf.f1Score) },
        { label: 'Recall (estimate)',    value: pct(perf.recallEst) },
        { label: 'False alarm rate',     value: pct(perf.falseAlarmRate) },
        { label: 'Avg review time',      value: formatMinutes(perf.avgResponseMin) ?? 'n/a' },
      ],
      incidents,
    })
    downloadCsv(csvFilename(range, now), csv)
  }

  const showContent = everLoaded
  const showSkeleton = !everLoaded && !error

  return (
    <div className="reports-page max-w-[1600px] space-y-8 pb-6">
      <ReportsHeader
        range={range}
        onRangeChange={setRange}
        onExportCsv={handleCsv}
        onPrint={() => window.print()}
        exportDisabled={!showContent}
      />

      <p className="hidden text-xs text-gray-500 print:block">
        {RANGE_LABEL[range]} · generated {new Date().toLocaleString()}
      </p>

      {error && (
        <div role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          <span>
            Couldn&rsquo;t load the report{showContent ? ' — showing the last loaded data' : ''} ({error}).
          </span>
          <button type="button" onClick={reload}
            className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100">
            Retry
          </button>
        </div>
      )}

      {showSkeleton && <ReportsSkeleton />}

      {showContent && (
        <div className={`space-y-8 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <HeadlineSummary text={headline} />

          <ReportSection title="Overview" subtitle="How the period went, at a glance">
            <OverviewKpis kpis={kpis} trend={trend} />
          </ReportSection>

          <ReportSection title="Incident trends" subtitle="How incident volume and severity changed">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <IncidentTrendChart data={trend} prevData={prevTrend} className="lg:col-span-8 anim-delay-1" />
              <SeverityBar data={severity} prevData={prevSeverity} className="lg:col-span-4 anim-delay-2" />
            </div>
          </ReportSection>

          <ReportSection
            title="AI accuracy"
            subtitle={`Computed from ${plural(reviewed, 'human-reviewed event')} · ${perf.truePositives} confirmed · ${perf.falsePositives} false alarms · ${perf.pending} pending`}
          >
            <div className="grid auto-rows-fr grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
              <AiMetricCard
                label="Precision" valueText={pctText(perf.precision)}
                delta={diff(perf.precision, perf.prevPrecision)}
                info="Of the detections a person reviewed, the share confirmed as real accidents: TP ÷ (TP + FP). The main detection-quality number."
                className="anim-delay-0"
              />
              <AiMetricCard
                label="F1 score" estimate valueText={pctText(perf.f1Score)}
                delta={diff(perf.f1Score, perf.prevF1Score)}
                info="Balances precision and recall: 2·P·R ÷ (P + R). An estimate, because recall here uses a proxy."
                className="anim-delay-1"
              />
              <AiMetricCard
                label="Recall" estimate valueText={pctText(perf.recallEst)}
                delta={diff(perf.recallEst, perf.prevRecallEst)}
                info="Confirmed events as a share of all detections: TP ÷ (TP + FP + pending). An upper-bound proxy — true recall needs to know about accidents the system missed."
                className="anim-delay-2"
              />
              <AiMetricCard
                label="False alarm rate" lowerIsBetter
                valueText={pctText(perf.falseAlarmRate)}
                delta={diff(perf.falseAlarmRate, perf.prevFalseAlarmRate)}
                info="Share of reviewed detections that were false alarms: FP ÷ (TP + FP), which equals 1 − precision. Lower is better."
                className="anim-delay-3"
              />
              <AiMetricCard
                label="Avg review time" valueText={formatMinutes(perf.avgResponseMin)} delta={null}
                info="Average time from an AI detection to a person's review decision."
                className="anim-delay-4"
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PrecisionChart data={perf.precisionTrend} className="anim-delay-1" />
              <ReviewTimeChart data={perf.responseTimeTrend} className="anim-delay-2" />
            </div>
          </ReportSection>

          <ReportSection title="Locations & cameras" subtitle="Where incidents happen and how cameras are doing">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <ZoneBars data={zones} className="anim-delay-1" />
              <ResponseTimes data={responseDist} className="anim-delay-2" />
              <CameraHealth cameras={cameras} className="anim-delay-3" />
            </div>
          </ReportSection>

          <ReportSection title="Incident log" subtitle="Every incident in this period">
            <IncidentList incidents={incidents} className="anim-delay-1" />
          </ReportSection>
        </div>
      )}
    </div>
  )
}

export default ReportsPage
```

- [ ] **Step 4: Remove the deprecated fields from `useReportsData.ts`**

In `ReportsKpis`, delete the block:

```ts

  // ── deprecated: removed in Task 11 together with the old KpiStrip ──
  avgResponseMin:   string
  responseGood:     boolean
  uptimeDelta:      number
  pendingCount:     number
```

In `computeKpis`, delete the three lines/blocks: (a) the comment + `responseMins`/`avgResponse` computation:

```ts
  // deprecated values — same (fake-baseline) logic as before, deleted in Task 11
  const responseMins = data.incidents.filter((i) => i.responseMin > 0).map((i) => i.responseMin)
  const avgResponse  = responseMins.length > 0
    ? responseMins.reduce((s, v) => s + v, 0) / responseMins.length
    : 0

```

and (b) from the returned object, the trailing block:

```ts

    avgResponseMin:  avgResponse.toFixed(1),
    responseGood:    avgResponse < 10.0,
    uptimeDelta:     +(avgUptime - 92.0).toFixed(1),
    pendingCount:    unresolved,
```

- [ ] **Step 5: Delete the superseded components**

```bash
cd frontend/src/pages/reports/components && git rm KpiCard.tsx KpiStrip.tsx TrendChart.tsx SeverityDonut.tsx DetectionMetricsPanel.tsx ZoneBarChart.tsx ResponseDistChart.tsx CameraTable.tsx IncidentLog.tsx
```

- [ ] **Step 6: Verify**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\).*//' | sort | uniq -c`
Expected: **11** errors total, none under `pages/reports/` (the 2 `DetectionMetricsPanel.tsx` ones are gone with the file); the remaining are the pre-existing ones in `AccidentAlert.tsx`, `AlertFeed.tsx`, `SystemHealthPanel.tsx`, `MapSidebar.tsx` (2), `MapView.tsx` (2), `useMonitoringAlerts.ts` (2), `PendingPage.tsx`, `ProfilePage.tsx`. Any error under `pages/reports/` (e.g. a leftover import of a deleted file) is a real bug — fix it.
Also: `grep -rn "KpiStrip\|SeverityDonut\|DetectionMetricsPanel\|CameraTable\|ZoneBarChart\|ResponseDistChart\|TrendChart\b" frontend/src --include=*.ts --include=*.tsx` → no matches outside comments.
Then `cd frontend && TMPDIR=/d/tmp npx vite build --outDir /d/tmp/vite-reports-check --emptyOutDir` → succeeds; `rm -rf /d/tmp/vite-reports-check`.
Then `curl` `/src/pages/reports/ReportsPage.tsx`, `/src/pages/reports/components/ReportsHeader.tsx`, `/src/pages/reports/components/ReportsSkeleton.tsx` → `200` (skim `ReportsPage.tsx` body for a Vite error overlay).

- [ ] **Step 7: Commit**

```bash
git add frontend/src/pages/reports/ReportsPage.tsx frontend/src/pages/reports/components/ReportsHeader.tsx frontend/src/pages/reports/components/ReportsSkeleton.tsx frontend/src/pages/reports/hooks/useReportsData.ts
git commit -m "feat(reports): swap Reports page to the redesigned sections; remove old components and fake baselines"
```
(The `git rm` in Step 5 already staged the deletions; confirm with `git status` that only the intended files are staged.)

---

### Task 12: Final verification

**Files:** none modified (fix in the file where a problem is found, following the same pattern, and note it in that commit).

- [ ] **Step 1: Whole-frontend type-check** — `cd frontend && npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -c "error TS"` → `11`, none in `pages/reports/`, `pages/alerts/`, `pages/clips/`, `components/ui/`, `components/detection/`.

- [ ] **Step 2: Production build** — `cd frontend && TMPDIR=/d/tmp npx vite build --outDir /d/tmp/vite-final --emptyOutDir` succeeds; then `rm -rf /d/tmp/vite-final`. Confirm `package.json`/`package-lock.json` are unchanged: `git diff master --stat -- frontend/package.json frontend/package-lock.json` → empty.

- [ ] **Step 3: Scope audit** — `git diff master --stat` lists only files under `frontend/src/pages/reports/`, `frontend/src/components/ui/InfoTip.tsx`, `frontend/src/index.css`, and the two docs (spec/plan). No `backend/` files, no other pages.

- [ ] **Step 4: Re-run the pure-helper checks** — both `node --experimental-strip-types /d/tmp/reports-checks/check-*.mts` scripts still print OK.

- [ ] **Step 5: Static checklist against the spec (read the code, report each as met / not met with file:line)**
  - Equal heights: no `col-span` wrapper `<div>` around a card in `ReportsPage.tsx`; every card is a `ReportCard` (`h-full`).
  - One spacing scale: no `p-3` / `p-4` / stray `gap-3` on report cards; sections `space-y-8`, grids `gap-4`.
  - No fake baselines: `grep -n "92\.0\|10\.0" frontend/src/pages/reports/hooks/useReportsData.ts` → none.
  - Colors: `grep -rn "#[0-9a-fA-F]\{6\}" frontend/src/pages/reports/components/*.tsx` → only `#008080`-family accent classes (`[#008080]`), `#fff`, no zone/bucket colors from the API used (`z.color`, `d.fill` unused).
  - Export: CSV cell formula-injection prefix present (`csvCell`); print block present in `index.css`.
  - States: skeleton, error banner with Retry, empty messages present.

- [ ] **Step 6: Hand-off list (do not claim verified)** — list for the user's manual pass: equal card heights at real widths (desktop, tablet, phone), hover/touch/keyboard readouts on the three line/column charts, InfoTip popovers, Export → CSV opens correctly in a spreadsheet, Print preview (chrome hidden, cards not split, whole lists printed), skeleton → content transition, error banner (stop the backend to see it), and the two open questions in the spec (10-minute target; green for Resolved).
