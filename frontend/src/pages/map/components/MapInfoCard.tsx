import {
  CloseOutlined,
  VideocamOutlined,
  WifiOutlined,
  SpeedOutlined,
  RouterOutlined,
} from '@mui/icons-material'
import type { MapCamera, CameraStatus } from '../data'

interface MapInfoCardProps {
  camera: MapCamera
  onClose: () => void
}

const STATUS_BADGE: Record<CameraStatus, string> = {
  online:   'text-[#008080] bg-[#008080]/10 border-[#008080]/25',
  degraded: 'text-amber-600 bg-amber-50 border-amber-200',
  offline:  'text-red-500   bg-red-50   border-red-200',
}

const STATUS_DOT: Record<CameraStatus, string> = {
  online:   'bg-[#008080] animate-pulse',
  degraded: 'bg-amber-400',
  offline:  'bg-red-400',
}

const STATUS_LABEL: Record<CameraStatus, string> = {
  online:   'Streaming Live',
  degraded: 'Signal Degraded',
  offline:  'No Signal',
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between">
    <span className="text-gray-400 text-xs">{label}</span>
    <span className="text-gray-700 text-xs font-medium">{value}</span>
  </div>
)

export const MapInfoCard = ({ camera, onClose }: MapInfoCardProps) => (
  <div className="bg-white border-t border-gray-200/70 overflow-hidden card-enter anim-delay-0
    rounded-t-2xl lg:rounded-2xl lg:w-72 lg:border lg:border-gray-200/70
    shadow-[0_-2px_16px_rgba(0,0,0,0.06),0_2px_20px_rgba(0,0,0,0.08)]">

    {/* Drag handle — visible on mobile only */}
    <div className="lg:hidden flex justify-center pt-2.5 pb-0">
      <div className="w-8 h-1 rounded-full bg-gray-200" />
    </div>

    {/* Header */}
    <div className="flex items-center gap-3 px-4 pt-3 lg:pt-4 pb-3 border-b border-gray-100">
      <div className="w-9 h-9 rounded-xl bg-[#008080]/10 flex items-center justify-center shrink-0">
        <VideocamOutlined style={{ fontSize: 18 }} className="text-[#008080]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-gray-900 font-semibold text-sm leading-tight">{camera.name}</p>
        <p className="text-gray-400 text-[11px]">{camera.zone} · {camera.protocol.toUpperCase()}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        title="Close"
        className="w-6 h-6 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors shrink-0"
      >
        <CloseOutlined style={{ fontSize: 13 }} />
      </button>
    </div>

    {/* Body */}
    <div className="px-4 py-3 space-y-3">
      {/* Status badge */}
      <div className="flex items-center justify-between">
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${STATUS_BADGE[camera.status]}`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[camera.status]}`} />
          {STATUS_LABEL[camera.status]}
        </span>
        <span className="text-gray-400 text-xs">{camera.protocol.toUpperCase()}</span>
      </div>

      {/* Details */}
      <div className="space-y-2">
        <Row label="Zone"     value={camera.zone} />
        <Row label="Protocol" value={camera.protocol.toUpperCase()} />
        <Row label="Stream"   value={camera.streamUrl.length > 28 ? camera.streamUrl.slice(0, 28) + '…' : camera.streamUrl} />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
        {[
          { Icon: WifiOutlined,   label: 'Status', value: camera.status },
          { Icon: RouterOutlined, label: 'Proto',  value: camera.protocol.toUpperCase() },
          { Icon: SpeedOutlined,  label: 'Lat',    value: camera.lat != null ? camera.lat.toFixed(4) : '—' },
        ].map(({ Icon, label, value }) => (
          <div key={label} className="flex flex-col items-center gap-1 bg-gray-50 rounded-xl py-2 border border-gray-100">
            <Icon style={{ fontSize: 13 }} className="text-gray-400" />
            <span className="text-gray-700 text-[10px] font-semibold capitalize">{value}</span>
            <span className="text-gray-400 text-[9px]">{label}</span>
          </div>
        ))}
      </div>

      {/* CTA */}
      <button
        type="button"
        className="w-full py-2 flex items-center justify-center gap-1.5
          bg-gray-900 hover:bg-gray-700 text-white text-xs font-semibold rounded-xl transition-colors"
      >
        <VideocamOutlined style={{ fontSize: 14 }} />
        View Camera Feed
      </button>
    </div>

  </div>
)

export default MapInfoCard
