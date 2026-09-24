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
