import { useState } from 'react'
import { UnfoldMoreOutlined } from '@mui/icons-material'
import type { CameraPerf, CameraStatus } from '../data'
import { Card } from '../../../components/ui/Card'

type SortKey = 'name' | 'uptime' | 'incidents'

const STATUS_PILL: Record<CameraStatus, string> = {
  online:   'bg-[#008080]/10 text-[#008080] border-[#008080]/20',
  degraded: 'bg-yellow-50 text-yellow-600 border-yellow-200',
  offline:  'bg-red-50 text-red-500 border-red-200',
}

const uptimeFill = (u: number) =>
  u > 95 ? '#008080' : u > 70 ? '#f59e0b' : '#ef4444'

const Th = ({
  label, sortKey, active, onClick,
}: {
  label: string; sortKey?: SortKey; active?: boolean; onClick?: () => void
}) => (
  <th
    onClick={onClick}
    className={`text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider py-2 px-3 whitespace-nowrap ${
      sortKey ? 'cursor-pointer select-none hover:text-gray-600' : ''
    }`}
  >
    <span className="flex items-center gap-0.5">
      {label}
      {sortKey && (
        <UnfoldMoreOutlined
          style={{ fontSize: 13 }}
          className={active ? 'text-[#008080]' : ''}
        />
      )}
    </span>
  </th>
)

export const CameraTable = ({ cameras }: { cameras: CameraPerf[] }) => {
  const [sortKey, setSortKey] = useState<SortKey>('uptime')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('desc') }
  }

  const sorted = [...cameras].sort((a, b) => {
    const v = sortKey === 'name'
      ? a.name.localeCompare(b.name)
      : (a[sortKey] as number) - (b[sortKey] as number)
    return sortDir === 'asc' ? v : -v
  })

  return (
    <Card padded={false} className="overflow-hidden card-enter anim-delay-3">
      <div className="px-3 pt-3 pb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-800">Camera Performance</h3>
        <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full">
          {cameras.length} cameras
        </span>
      </div>

      <div className="overflow-y-auto scrollbar-thin-minimal max-h-[272px]">
        <table className="w-full">
          <thead className="sticky top-0 bg-gray-50/90 backdrop-blur-sm border-y border-gray-100">
            <tr>
              <Th label="Camera"    sortKey="name"      active={sortKey === 'name'}      onClick={() => toggleSort('name')} />
              <Th label="Zone" />
              <Th label="Status" />
              <Th label="Uptime"    sortKey="uptime"    active={sortKey === 'uptime'}    onClick={() => toggleSort('uptime')} />
              <Th label="Incidents" sortKey="incidents" active={sortKey === 'incidents'} onClick={() => toggleSort('incidents')} />
              <Th label="Last Event" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((cam, i) => (
              <tr
                key={cam.name}
                className={`border-b border-gray-50 hover:bg-gray-50/80 transition-colors ${
                  i % 2 === 1 ? 'bg-gray-50/40' : ''
                }`}
              >
                <td className="py-2 px-3 text-xs font-semibold text-gray-800">{cam.name}</td>
                <td className="py-2 px-3 text-xs text-gray-500">{cam.zone}</td>
                <td className="py-2 px-3">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${STATUS_PILL[cam.status]}`}>
                    {cam.status}
                  </span>
                </td>
                <td className="py-2 px-3">
                  <div className="flex items-center gap-2">
                    <div className="w-14 h-1.5 bg-gray-100 rounded-full overflow-hidden shrink-0">
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        width="100%"
                        height="6"
                        aria-hidden="true"
                      >
                        <rect
                          x={0} y={0}
                          width={cam.uptime.toFixed(1)}
                          height={6}
                          rx={3}
                          fill={uptimeFill(cam.uptime)}
                        />
                      </svg>
                    </div>
                    <span className="text-xs text-gray-700 tabular-nums">
                      {cam.uptime > 0 ? `${cam.uptime.toFixed(1)}%` : '—'}
                    </span>
                  </div>
                </td>
                <td className="py-2 px-3 text-xs text-gray-700 tabular-nums">{cam.incidents}</td>
                <td className="py-2 px-3 text-xs text-gray-400 whitespace-nowrap">{cam.lastEvent}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export default CameraTable
