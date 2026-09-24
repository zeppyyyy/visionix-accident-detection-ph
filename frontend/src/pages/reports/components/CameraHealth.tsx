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
                  {c.uptime > 0 ? `${c.uptime.toFixed(1)}%` : '—'}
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
