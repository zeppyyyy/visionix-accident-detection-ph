# Reports & Analytics — full redesign

## Context

`pages/reports/ReportsPage.tsx` was restyled structurally last round (Card wrappers, SegmentedControl
range picker, SectionHeader groupings). The user now asks for a **whole redesign**: cards of unequal
height, uneven/unnecessary spacing, and analytics that are not clear or digestible. Direction: follow
Apple's UI/UX principles and color theory, with charts that are easy to understand.

Decisions already made with the user (this brainstorm):
- Audience is **both**: operators glancing ("is anything wrong?") and managers reviewing a period.
  → one scrolling report, headline first, detail below.
- **Export**: both **CSV** and **Print/PDF** from one Export menu (the current button does nothing).
- **AI-accuracy metrics**: keep **all five** cards equally prominent (Precision, F1, Recall, False
  Alarm Rate, Avg Review Time); fix their heights/spacing and move formula text into popovers.
- Layout: **Approach 1** — single scrolling report: headline sentence, Overview, Incident trends,
  AI accuracy, Locations & cameras, Incident log.
- Charts: minimal chrome, direct labels, one emphasized series, hover/tap readouts, hand-rolled SVG.
- Color palette stays: teal `#008080` primary accent (matches the rest of the app and the user's
  earlier instruction). Chart colors are rebuilt around it (see Color).

## Root causes found in the current code

- **Uneven heights**: rows are `grid grid-cols-12` whose cells are plain `<div className="col-span-N">`
  wrappers; the `Card` inside each wrapper does not fill the wrapper, so each card is as tall as its
  own content.
- **Spacing**: three card paddings (`p-3`, `p-4`, none), 9–10px text, mixed gaps.
- **Fake baselines** (violates CLAUDE.md "never fake"): `useReportsData.ts` `computeKpis` compares
  camera uptime to a hardcoded `92.0` and average response to a hardcoded `10.0`. The API returns no
  previous-period value for either.
- **Dead control**: the header Export button has no handler.
- **Ignored states**: `useReportsData` returns `loading`/`error`; `ReportsPage` uses neither.
- Overlapping ideas: incident volume shown three ways (KPI, trend, donut); a second scale (review
  time bars) drawn inside the precision chart.

## Goals

- Every row of cards has **equal card heights by construction**, on one spacing scale.
- Analytics a non-specialist can read: a plain-language headline, big numbers, direct-labelled charts.
- Only real comparisons are shown; no invented baselines.
- Export that works (CSV + print/PDF).
- Honest loading / empty / error states.

## Non-goals / constraints

- **No backend/API changes.** `api/reports.ts` shapes stay as they are. (`useReportsData` may drop
  the two fake-baseline fields.)
- **No new npm dependencies, no chart library** — hand-rolled SVG as today.
- **No palette change** beyond the chart-color rules below; **no other pages touched**.
- The `ClipModal` stays as is (out of scope). The page shell (`fixed` box under the topbar, beside
  the sidebar) and the app sidebar/topbar layout stay.
- No frontend test runner exists and none is added.

## Layout system

- Page: **normal document flow inside `AppShell`'s already-scrolling `<main>`** (the page's own
  `fixed top-[6rem] left-[5rem] ...` box is removed — it ignored the mobile bottom nav and made
  print impossible). **32px between sections; 16px between cards; 20px padding inside every card**
  (one scale, replaces `p-3`/`p-4`).
- Each section is one CSS grid (`grid`, `items-stretch`, `auto-rows-fr` for wrapped rows); every
  card gets `h-full` and is a direct grid child (the `col-span` wrapper divs are removed), so cards
  in a row are equal height by construction. Content inside a card is distributed with flex so
  shorter content does not leave a dead gap; list-type cards (camera health, incident log, zones)
  cap their own height and scroll **inside the card**.
- Responsive: 4- and 5-card rows collapse 4→2→1 (5-card: 5→3→2→1); chart rows stack below `lg`;
  cards stay equal-height within each row at every breakpoint.
- Section header: small uppercase label + one-line plain-language subtitle
  (`ReportSection` wrapper, local to `pages/reports/components`). The page `<h1>` (`text-2xl`,
  from the last round) stays the largest text.
- Motion: reuse the existing `card-enter` + `anim-delay-N` stagger; hover readouts on charts.

## Sections

### Header
Title + range `SegmentedControl` (7D/30D/90D, existing) + **Export menu** (see Export).

### Headline
One sentence built from real data, e.g. "30 incidents in the last 30 days, 4 fewer than the previous
30. 83% were resolved. 2 cameras need attention." Each clause appears only when its data exists (no
comparison clause without a previous value; no "resolved" clause with 0 incidents). Empty period:
"No incidents in this period." Built by a pure function `buildHeadline(...)`.

### Overview — 4 equal KPI cards
| Card | Value | Change badge | Visual |
|---|---|---|---|
| Total Incidents | count | ± vs previous period (`prevTrend`, real) | sparkline of daily counts, latest day teal |
| Resolution Rate | % | ± vs previous (`prevSeverity`, real) | slim progress ring |
| Camera Uptime | % avg | **none** (no real baseline) | slim bar; "N offline · M degraded" |
| Unresolved | count (critical + warning) | ± vs previous (`prevSeverity`, real; fewer is better) | slim bar of unresolved share |

*Amended during planning:* the originally specified 4th card "Avg Response Time" is dropped from
Overview. Backend check (`reports.py` `_response_min` / `_avg_response`) shows the incident
"response time" **and** the performance "avg response" are both `reviewed_at − detected_at`
(detection → human review) — the same metric — so it appears once, as the **Avg Review Time** card
in AI accuracy, and the response-time chart is titled "Time to review".

Change badge: arrow + signed number + "vs previous"; green = better, red = worse; direction is always
also shown as arrow/word so color is not the only cue. Lower-is-better handled per metric.

### Incident trends — 2 equal cards (8/4 split at ≥lg)
- **Incidents over time**: smooth teal line + soft gradient fill (this period); previous period as a
  dashed gray line aligned day-by-day; 3 hairline gridlines with a few round-number y-ticks; peak day
  labelled directly; hover/tap shows a readout ("Mar 12 · 6 incidents · prev 4"); legend is two
  words top-right ("This period", "Previous").
- **Severity split**: replaces the donut with **one proportional bar** (Critical / Warning /
  Resolved) plus a labelled list beneath (name, count, %). Change vs previous where the API has it.

### AI accuracy — 5 equal cards + 2 charts
- Cards: **Precision, F1 (est.), Recall (est.), False Alarm Rate, Avg Review Time.** Label, big
  number, change vs previous (real for the first four; Avg Review Time has none), info icon. The
  formula/caveat text lives in an **InfoTip popover** (click/tap/focus, Escape closes) instead of a
  9px paragraph. F1 and Recall carry an "estimate" tag. False Alarm: lower is better. The rainbow
  colored top borders are removed — cards are neutral; only the change badge is colored.
- Charts (two equal cards): **Precision over time** (teal line, faint dashed 90% reference labelled
  directly) and **Average review time** (its own scale) — the review-time bars are removed from the
  precision chart.
- "Not enough reviewed events" empty state retained where data is insufficient.

### Locations & cameras — 3 equal-height cards
- **Incidents by zone**: horizontal bars, sorted high→low, value at bar end, single teal color.
- **Time to review** (was "Response times"): columns per bucket (the backend's `< 5m`, `5–10m`,
  `10–15m`, `15+ m`), direct labels, a dashed 10-minute target line between `5–10m` and `10–15m`;
  buckets at/after 10 min amber, earlier ones teal.
- **Camera health**: list sorted worst→best (offline, degraded, online): status dot, name + zone,
  uptime mini-bar + %, last event. Scrolls inside the card.

### Incident log
Simplified columns: severity dot, title, camera · zone, date, response time, plates, clip button.
Filter row becomes the existing `SegmentedControl` (All/Critical/Warning/Resolved). Plates/clip
columns hidden when no row has data. `ClipModal` unchanged. Card fills its grid cell; list scrolls
inside it.

## Color (analytics rules)
- Teal `#008080`: the one emphasized series and interactive state only.
- Neutral grays: axes, gridlines (hairline), comparison/previous series (`#D1D5DB` dashed), text.
- Red / amber / green (`red-500`, `amber-500`, `emerald-600`): **status meaning only** — severity,
  camera status, over/under target, change-badge good/bad.
- Zone/bucket colors sent by the API (`ZonePoint.color`, `DistPoint.fill`) are **ignored** in favor of
  the rules above (avoids rainbow charts).
- **Deliberate change**: "Resolved" becomes green (was teal in the old donut/log) so teal is not
  overloaded (accent vs. status). Flagged in Open questions.

## Charts — implementation approach
- Hand-rolled SVG, sized by `viewBox` and rendered with `width="100%"`; shared pure helpers in
  `pages/reports/lib/chartMath.ts` (nice y-ticks, path smoothing, scale fns, hover index lookup).
- Hover/tap readout: pointer events on the plot area → nearest-point index → small tooltip
  (`ChartTooltip`, absolutely positioned, `pointer-events-none`); touch supported.
- Accessibility: each chart `role="img"` with an `aria-label` summarizing the data; readouts are an
  enhancement, not the only way to get values (values are also labelled directly or listed).
- No animation libraries; reuse `card-enter`. Respect `prefers-reduced-motion` if any motion is added.

## Export
- Header **Export menu** (button + small menu; Escape/outside-click closes).
- **CSV**: built client-side by pure `buildReportCsv(...)`: a summary block (period, generated-at,
  headline metrics) then one row per incident (id, title, severity, camera, zone, date,
  responseMin, status, plates joined with `;`). Values are quoted/escaped; **cells starting with
  `=`, `+`, `-`, `@` are prefixed with `'`** (CSV/formula injection — titles come from data). UTF-8
  with BOM for Excel. Filename `visionix-report-<range>-<YYYY-MM-DD>.csv`.
- **Print / PDF**: `window.print()` plus an `@media print` stylesheet: hides app sidebar/topbar, the
  range control and Export menu, makes the page shell static (no fixed/scroll box), sets cards to
  `break-inside: avoid`, keeps colors (`print-color-adjust: exact`).

## States
- **Loading**: skeleton cards of the same size/grid so layout does not jump.
- **Empty period** (no incidents): headline says so; charts show a concise empty message instead of
  blank axes; KPI cards show `0` / `—` honestly.
- **Error**: inline banner with the message and a Retry button (needs a `reload` in
  `useReportsData`, additive).

## File structure (frontend only)
- `pages/reports/ReportsPage.tsx` — shell, sections, states.
- `pages/reports/lib/` — `headline.ts`, `exportCsv.ts`, `chartMath.ts` (pure, no React/DOM).
- `pages/reports/components/` — `ReportSection`, `HeadlineSummary`, `KpiCard`/`KpiStrip` (rewritten),
  `TrendChart`, `SeverityBar` (replaces `SeverityDonut`), `AiMetricCard`, `PrecisionChart`,
  `ReviewTimeChart`, `ZoneBarChart`, `ResponseDistChart`, `CameraHealth` (replaces `CameraTable`),
  `IncidentLog`, `ExportMenu`, `ReportsHeader`, `ReportsSkeleton`, `ChartTooltip`;
  `DetectionMetricsPanel` is dissolved into `AiMetricCard` + the two charts.
- `components/ui/InfoTip.tsx` — small reusable popover (also usable elsewhere later).
- `pages/reports/hooks/useReportsData.ts` — drop the fake baselines (`uptimeDelta`, `responseGood`),
  add `reload`.
- Print rules in `index.css` (`@media print`) or a small `print` block next to the shell.

## Testing
No test runner exists; none is added. Pure functions (`buildHeadline`, `buildReportCsv` incl.
injection/escaping cases, `chartMath`) live in `lib/` with no React/DOM imports so they can be
exercised by a throwaway script during implementation (not committed). Verification per task:
`tsc --noEmit` (no new errors vs the 13 pre-existing), `vite build`, dev-server module transforms.
Visual/interactive behavior (hover readouts, equal heights at real widths, print preview, phone
layout) cannot be verified without a browser here and is handed to the user for a manual pass.

## Open questions / risks
- The **10-minute response target** is an existing UI assumption, not from the backend or a spec —
  confirm it is the right target (it appears as a labelled marker, not a comparison).
- "Resolved" **teal → green** in charts: a deliberate departure from the existing teal-for-resolved
  convention in this page; confirm.
- Corrected during planning: `avgResponseMin` (incident) and `PerformanceData.avgResponseMin` are the
  same metric (detection→review); shown once as "Avg Review Time"; Overview's 4th card is "Unresolved".
- Equal-height rows with scrolling lists mean long camera/incident lists scroll inside their cards;
  needs a real-width visual check.
- Print stylesheet must target the app's sidebar/topbar elements; exact selectors are confirmed at
  plan time.
