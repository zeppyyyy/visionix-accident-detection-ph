import type { ReactNode } from 'react'
import type { DayPoint } from '../data'
import type { ReportsKpis } from '../hooks/useReportsData'
import { ReportCard } from './ReportCard'
import { ChangeBadge } from './ChangeBadge'
import { PALETTE } from '../lib/palette'
import { smoothPath, scalePoints } from '../lib/chartMath'

const Sparkline = ({ values }: { values: number[] }) => {
  if (values.length < 2) return null
  const VW = 240
  const VH = 32
  const pts  = scalePoints(values, { x: 4, y: 5, w: VW - 8, h: VH - 10 }, Math.max(...values, 1))
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="h-10 w-full" preserveAspectRatio="xMinYMax meet" role="img" aria-label="Daily incident counts">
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
      {p > 0 && (
        <circle cx="24" cy="24" r={R} fill="none" stroke={PALETTE.accent} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${(C * p) / 100} ${C}`} transform="rotate(-90 24 24)" />
      )}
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
        value={kpis.resRate !== null ? `${kpis.resRate}%` : '—'}
        badge={<ChangeBadge delta={kpis.resRateDelta} unit="%" />}
        aside={kpis.resRate !== null
          ? <ProgressRing pct={kpis.resRate} label={`${kpis.resRate}% of incidents resolved`} />
          : undefined}
        note={`${kpis.resolvedCount} resolved · ${kpis.unresolvedCount} unresolved`}
      />
      <KpiTile
        delay={2}
        label="Camera uptime"
        value={uptime !== null ? `${kpis.avgUptime}%` : '—'}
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
