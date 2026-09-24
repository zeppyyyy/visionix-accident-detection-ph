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
          {sorted.map((z, i) => (
            <li key={`${z.name}-${i}`}>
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
