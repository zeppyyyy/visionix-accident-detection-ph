import { useState } from 'react'
import {
  VideocamOutlined,
  ReportProblemOutlined,
  SearchOutlined,
  FiberManualRecord,
  WifiOutlined,
  WifiOffOutlined,
  SignalWifiStatusbarConnectedNoInternet4Outlined,
} from '@mui/icons-material'
import type { MapCamera, MapIncident, MapFilters, CameraStatus } from '../data'

interface MapSidebarProps {
  cameras: MapCamera[]
  allCameras: MapCamera[]
  incidents: MapIncident[]
  filters: MapFilters
  onFiltersChange: (f: MapFilters) => void
  selectedCamera: string | null
  onCameraSelect: (id: string) => void
  selectedIncident: string | null
  onIncidentSelect: (id: string) => void
}

type Tab = 'cameras' | 'incidents'

const ZONES = ['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4']

const STATUS_COLOR: Record<CameraStatus, string> = {
  online:   'text-[#008080]',
  degraded: 'text-yellow-500',
  offline:  'text-red-400',
}

const SEVERITY_STYLE = {
  critical: 'bg-red-50 text-red-500 border border-red-200',
  warning:  'bg-yellow-50 text-yellow-600 border border-yellow-200',
  resolved: 'bg-gray-100 text-gray-500 border border-gray-200',
}

const SEVERITY_DOT = {
  critical: 'bg-red-400',
  warning:  'bg-yellow-400',
  resolved: 'bg-gray-400',
}

const StatusToggle = ({
  status, active, count, onToggle,
}: { status: CameraStatus; active: boolean; count: number; onToggle: () => void }) => {
  const icons: Record<CameraStatus, React.ReactNode> = {
    online:   <WifiOutlined style={{ fontSize: 11 }} />,
    degraded: <SignalWifiStatusbarConnectedNoInternet4Outlined style={{ fontSize: 11 }} />,
    offline:  <WifiOffOutlined style={{ fontSize: 11 }} />,
  }
  const colors: Record<CameraStatus, string> = {
    online:   'text-[#008080] border-[#008080]/40 bg-[#008080]/10',
    degraded: 'text-yellow-600 border-yellow-400/40 bg-yellow-400/10',
    offline:  'text-red-500 border-red-400/40 bg-red-400/10',
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-medium transition-all ${
        active ? colors[status] : 'text-gray-400 border-gray-200 bg-transparent opacity-60'
      }`}
    >
      {icons[status]}
      <span className="capitalize">{status}</span>
      <span className="text-[9px] opacity-70">({count})</span>
    </button>
  )
}

export const MapSidebar = ({
  cameras, allCameras, incidents, filters, onFiltersChange,
  selectedCamera, onCameraSelect, selectedIncident, onIncidentSelect,
}: MapSidebarProps) => {
  const [tab, setTab]       = useState<Tab>('cameras')
  const [search, setSearch] = useState('')

  const query = search.toLowerCase()
  const filteredCams = cameras.filter((c) => c.name.toLowerCase().includes(query) || c.zone.toLowerCase().includes(query))
  const filteredInc  = incidents.filter((i) => i.title.toLowerCase().includes(query) || i.camera.toLowerCase().includes(query))

  const toggleStatus = (s: CameraStatus) =>
    onFiltersChange({ ...filters, statuses: { ...filters.statuses, [s]: !filters.statuses[s] } })

  const countByStatus = (s: CameraStatus) => allCameras.filter((c) => c.status === s).length

  return (
    <div className="w-64 flex flex-col bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden card-enter anim-delay-1">

      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-gray-100 shrink-0">
        <h2 className="text-gray-800 text-sm font-semibold tracking-tight mb-3">Tracking Panel</h2>

        {/* Zone filter pills */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {ZONES.map((zone) => (
            <button
              key={zone}
              type="button"
              onClick={() => onFiltersChange({ ...filters, activeZone: filters.activeZone === zone ? null : zone })}
              className={`text-[10px] px-2.5 py-0.5 rounded-full font-medium transition-all ${
                filters.activeZone === zone
                  ? 'bg-[#008080] text-white shadow-sm'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {zone}
            </button>
          ))}
        </div>

        {/* Status toggles */}
        <div className="flex gap-1.5 flex-wrap">
          {(['online', 'degraded', 'offline'] as CameraStatus[]).map((s) => (
            <StatusToggle
              key={s}
              status={s}
              active={filters.statuses[s]}
              count={countByStatus(s)}
              onToggle={() => toggleStatus(s)}
            />
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-b border-gray-100">
        {([
          { key: 'cameras',   Icon: VideocamOutlined,      label: 'Cameras',   count: cameras.length },
          { key: 'incidents', Icon: ReportProblemOutlined, label: 'Incidents', count: incidents.filter((i) => i.active).length },
        ] as const).map(({ key, Icon, label, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2 ${
              tab === key
                ? 'text-gray-900 border-[#008080]'
                : 'text-gray-400 border-transparent hover:text-gray-600'
            }`}
          >
            <Icon style={{ fontSize: 13 }} />
            {label}
            <span className={`text-[9px] px-1.5 py-0 rounded-full ${
              tab === key ? 'bg-[#008080]/15 text-[#008080]' : 'bg-gray-100 text-gray-500'
            }`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="px-3 py-2.5 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-2.5 py-1.5">
          <SearchOutlined style={{ fontSize: 13 }} className="text-gray-400 shrink-0" />
          <input
            type="text"
            placeholder={tab === 'cameras' ? 'Search cameras…' : 'Search incidents…'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-gray-700 text-xs placeholder-gray-400 outline-none"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin-minimal min-h-0">
        {tab === 'cameras' ? (
          filteredCams.length === 0 ? (
            <p className="text-gray-400 text-xs text-center py-8">No cameras match</p>
          ) : (
            filteredCams.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onCameraSelect(cam.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left border-b border-gray-50 ${
                  selectedCamera === cam.id ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <FiberManualRecord className={STATUS_COLOR[cam.status]} style={{ fontSize: 8 }} />
                <div className="flex-1 min-w-0">
                  <p className="text-gray-800 text-xs font-medium">{cam.name}</p>
                  <p className="text-gray-400 text-[10px]">{cam.zone} &middot; {cam.ip}</p>
                </div>
                <span className="text-gray-400 text-[10px] shrink-0 capitalize">{cam.status}</span>
              </button>
            ))
          )
        ) : (
          filteredInc.length === 0 ? (
            <p className="text-gray-400 text-xs text-center py-8">No incidents match</p>
          ) : (
            incidents.filter((i) => filteredInc.includes(i)).map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => onIncidentSelect(inc.id)}
                className={`w-full flex items-start gap-3 px-4 py-2.5 transition-colors text-left border-b border-gray-50 ${
                  selectedIncident === inc.id ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full mt-1 shrink-0 ${SEVERITY_DOT[inc.severity]} ${inc.active && inc.severity === 'critical' ? 'animate-pulse' : ''}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-gray-800 text-xs font-medium truncate">{inc.title}</p>
                  <p className="text-gray-400 text-[10px]">{inc.camera} &middot; {inc.time}</p>
                </div>
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium shrink-0 mt-0.5 ${SEVERITY_STYLE[inc.severity]}`}>
                  {inc.severity}
                </span>
              </button>
            ))
          )
        )}
      </div>
    </div>
  )
}

export default MapSidebar
