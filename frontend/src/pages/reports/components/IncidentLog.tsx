import { useState } from 'react'
import { FiberManualRecord } from '@mui/icons-material'
import PlayArrowIcon         from '@mui/icons-material/PlayArrow'
import type { IncidentRecord, Severity } from '../data'
import { ClipModal } from './ClipModal'
import { Card } from '../../../components/ui/Card'

type Filter = 'all' | Severity

const SEV_DOT: Record<Severity, string> = {
  critical: 'text-red-400',
  warning:  'text-yellow-400',
  resolved: 'text-[#008080]',
}

const SEV_PILL: Record<Severity, string> = {
  critical: 'bg-red-50 text-red-500 border-red-200',
  warning:  'bg-yellow-50 text-yellow-600 border-yellow-200',
  resolved: 'bg-[#008080]/10 text-[#008080] border-[#008080]/20',
}

const STATUS_PILL: Record<string, string> = {
  open:     'bg-orange-50 text-orange-500 border-orange-200',
  resolved: 'bg-gray-50 text-gray-400 border-gray-200',
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all',      label: 'All'      },
  { key: 'critical', label: 'Critical' },
  { key: 'warning',  label: 'Warning'  },
  { key: 'resolved', label: 'Resolved' },
]

const HEADERS = ['ID', 'Incident', 'Severity', 'Camera', 'Zone', 'Date', 'Response', 'Plates', 'Clip', 'Status']

export const IncidentLog = ({ incidents }: { incidents: IncidentRecord[] }) => {
  const [filter,       setFilter]       = useState<Filter>('all')
  const [activeClip,   setActiveClip]   = useState<IncidentRecord | null>(null)

  const visible = filter === 'all' ? incidents : incidents.filter((i) => i.severity === filter)

  return (
    <>
      <Card padded={false} className="overflow-hidden card-enter anim-delay-5">
        {/* Header */}
        <div className="px-3 pt-3 pb-2 flex items-center justify-between border-b border-gray-100">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Incident History</h3>
            <p className="text-[10px] text-gray-400 mt-0.5">{incidents.length} total records</p>
          </div>
          <div className="flex items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`text-[10px] font-semibold px-3 py-1.5 rounded-full transition-all ${
                  filter === f.key
                    ? 'bg-[#008080] text-white shadow-sm'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {HEADERS.map((h) => (
                  <th
                    key={h}
                    className="text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider py-2 px-3 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((inc, i) => (
                <tr
                  key={inc.id}
                  className={`border-b border-gray-50 hover:bg-gray-50/80 transition-colors ${
                    i % 2 === 1 ? 'bg-gray-50/40' : ''
                  }`}
                >
                  <td className="py-2 px-3 text-[10px] font-mono text-gray-400">{inc.id}</td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      <FiberManualRecord className={SEV_DOT[inc.severity]} style={{ fontSize: 8 }} />
                      <span className="text-xs font-medium text-gray-800 whitespace-nowrap">{inc.title}</span>
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${SEV_PILL[inc.severity]}`}>
                      {inc.severity}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-xs text-gray-500">{inc.camera}</td>
                  <td className="py-2 px-3 text-xs text-gray-500">{inc.zone}</td>
                  <td className="py-2 px-3 text-xs text-gray-400 whitespace-nowrap">{inc.date}</td>
                  <td className="py-2 px-3 text-xs text-gray-700 tabular-nums">
                    {inc.responseMin > 0 ? `${inc.responseMin.toFixed(1)}m` : '—'}
                  </td>

                  {/* Plates */}
                  <td className="py-2 px-3">
                    {inc.plates.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {inc.plates.map((plate) => (
                          <span
                            key={plate}
                            className="font-mono text-[10px] font-black bg-white text-gray-900 px-1.5 py-0.5 rounded border border-gray-300 tracking-wider shadow-sm whitespace-nowrap"
                          >
                            {plate}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-gray-300">—</span>
                    )}
                  </td>

                  {/* Clip */}
                  <td className="py-2 px-3">
                    {inc.clip ? (
                      <button
                        type="button"
                        onClick={() => setActiveClip(inc)}
                        className="flex items-center gap-1 text-[10px] font-semibold text-[#008080] bg-[#008080]/10 hover:bg-[#008080]/20 px-2 py-1 rounded-full transition-colors whitespace-nowrap"
                      >
                        <PlayArrowIcon style={{ fontSize: 12 }} />
                        Play
                      </button>
                    ) : (
                      <span className="text-[10px] text-gray-300">—</span>
                    )}
                  </td>

                  <td className="py-2 px-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${STATUS_PILL[inc.status]}`}>
                      {inc.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {visible.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-400">
              No incidents match this filter
            </div>
          )}
        </div>
      </Card>

      {activeClip && (
        <ClipModal incident={activeClip} onClose={() => setActiveClip(null)} />
      )}
    </>
  )
}

export default IncidentLog
