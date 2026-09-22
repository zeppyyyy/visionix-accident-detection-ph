import { VideocamOutlined, ReportProblemOutlined } from '@mui/icons-material'
import type { MapCamera, MapIncident } from '../data'

interface MapStatsBarProps {
  cameras:   MapCamera[]
  incidents: MapIncident[]
}

const VDivider = () => <div className="w-px h-4 bg-gray-200 shrink-0" />

const StatusCount = ({
  color,
  textColor,
  count,
  label,
  hideLabel,
}: {
  color:     string
  textColor: string
  count:     number
  label:     string
  hideLabel?: boolean
}) => (
  <div className="flex items-center gap-1.5">
    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${color}`} />
    <span className={`text-xs font-semibold tabular-nums ${textColor}`}>{count}</span>
    {/* Label hidden on narrow mobile to keep the bar compact */}
    {!hideLabel && <span className="hidden sm:inline text-gray-400 text-[10px]">{label}</span>}
  </div>
)

export const MapStatsBar = ({ cameras, incidents }: MapStatsBarProps) => {
  const online   = cameras.filter((c) => c.status === 'online').length
  const degraded = cameras.filter((c) => c.status === 'degraded').length
  const offline  = cameras.filter((c) => c.status === 'offline').length
  const active   = incidents.filter((i) => i.active).length

  return (
    <div className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-2 sm:py-2.5
      bg-white/95 backdrop-blur-sm border border-gray-200/80 rounded-xl
      shadow-[0_2px_12px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)]
      card-enter anim-delay-0">

      {/* Live indicator */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#008080] animate-pulse" />
        <span className="text-[10px] font-semibold text-[#008080] uppercase tracking-wider">Live</span>
      </div>

      <VDivider />

      {/* Camera total */}
      <div className="flex items-center gap-1.5 shrink-0">
        <VideocamOutlined style={{ fontSize: 13 }} className="text-gray-400" />
        <span className="text-gray-700 text-xs font-semibold tabular-nums">{cameras.length}</span>
        <span className="hidden sm:inline text-gray-400 text-[10px]">cameras</span>
      </div>

      <VDivider />

      {/* Status breakdown — labels hidden on small screens, visible on sm+ */}
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        <StatusCount color="bg-[#008080]" textColor="text-[#008080]" count={online}   label="online"   />
        <StatusCount color="bg-amber-400" textColor="text-amber-600" count={degraded} label="degraded" />
        <StatusCount color="bg-red-400"   textColor="text-red-500"   count={offline}  label="offline"  />
      </div>

      <VDivider />

      {/* Active incidents */}
      <div className="flex items-center gap-1.5 shrink-0">
        <ReportProblemOutlined
          style={{ fontSize: 13 }}
          className={active > 0 ? 'text-red-400' : 'text-gray-400'}
        />
        <span className={`text-xs font-semibold tabular-nums ${active > 0 ? 'text-red-500' : 'text-gray-500'}`}>
          {active}
        </span>
        <span className="hidden sm:inline text-gray-400 text-[10px]">active</span>
      </div>
    </div>
  )
}

export default MapStatsBar
