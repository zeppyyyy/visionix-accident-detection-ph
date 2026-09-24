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
                  {inc.responseMin > 0 ? `${inc.responseMin.toFixed(1)}m` : '—'}
                </div>
                <span className="w-12 shrink-0 text-right">
                  {inc.status === 'open' && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      Open
                    </span>
                  )}
                </span>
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
                        aria-label={`Play clip: ${inc.title}`}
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
