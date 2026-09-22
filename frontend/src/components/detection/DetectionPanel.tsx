import {
  DirectionsCarOutlined,
  TwoWheelerOutlined,
  LocalShippingOutlined,
  PedalBikeOutlined,
  VideocamOutlined,
  WarningAmberOutlined,
} from '@mui/icons-material'
import type { DetectionFrame, DetectionResult, AccidentDetection } from '../../api/detection'
import type { DetectionStatus } from '../../hooks/useDetectionStream'

type SvgIcon = typeof DirectionsCarOutlined

const CLASS_ICON: Record<string, SvgIcon> = {
  car:        DirectionsCarOutlined,
  truck:      LocalShippingOutlined,
  bus:        LocalShippingOutlined,
  motorcycle: TwoWheelerOutlined,
  bicycle:    PedalBikeOutlined,
}

const CLASS_COLOR: Record<string, string> = {
  car:        'text-[#00e5cc]',
  motorcycle: 'text-amber-400',
  truck:      'text-red-400',
  bus:        'text-purple-400',
  bicycle:    'text-blue-400',
}

const STATUS_BADGE: Record<DetectionStatus, { label: string; cls: string }> = {
  live:       { label: 'LIVE',      cls: 'text-[#008080] bg-[#008080]/10 border border-[#008080]/20' },
  connecting: { label: 'STARTING',  cls: 'text-amber-600 bg-amber-50 border border-amber-200' },
  error:      { label: 'ERROR',     cls: 'text-red-500 bg-red-50 border border-red-200' },
  idle:       { label: 'RECONNECT', cls: 'text-gray-400 bg-gray-100 border border-gray-200' },
  off:        { label: 'OFF',       cls: 'text-gray-400 bg-gray-100 border border-gray-200' },
}

interface DetectionPanelProps {
  frame:     DetectionFrame | null
  status:    DetectionStatus
  accidents?: AccidentDetection[]
}

const DetRow = ({ det }: { det: DetectionResult }) => {
  const Icon  = CLASS_ICON[det.class] ?? VideocamOutlined
  const color = CLASS_COLOR[det.class] ?? 'text-gray-400'
  return (
    <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-2.5 py-2 border border-gray-100">
      <Icon style={{ fontSize: 14 }} className={`${color} shrink-0`} />
      <div className="flex-1 min-w-0">
        <span className="text-xs font-semibold text-gray-800 capitalize">{det.class}</span>
        {det.plate && (
          <span className="ml-2 text-[10px] font-mono font-bold text-[#008080] bg-[#008080]/10 px-1.5 py-0.5 rounded">
            {det.plate}
          </span>
        )}
      </div>
      <span className="text-[10px] text-gray-400 tabular-nums shrink-0">
        {Math.round(det.confidence * 100)}%
      </span>
    </div>
  )
}

const AccidentRow = ({ acc }: { acc: AccidentDetection }) => (
  <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
    <WarningAmberOutlined style={{ fontSize: 14 }} className="text-red-500 shrink-0 mt-0.5" />
    <div className="flex-1 min-w-0">
      <p className="text-[11px] font-bold text-red-700">
        {acc.vehicles.map((v) => v.class).join(' ↔ ')}
      </p>
      <div className="flex flex-wrap gap-1 mt-1">
        {acc.vehicles.map((v, i) => (
          <span key={i} className="text-[10px] text-red-500">
            {v.color && `${v.color} `}{v.class}{v.plate ? ` · ${v.plate}` : ''}
          </span>
        ))}
      </div>
    </div>
    <span className="text-[10px] font-bold text-red-400 tabular-nums shrink-0">
      {Math.round(acc.confidence * 100)}%
    </span>
  </div>
)

export const DetectionPanel = ({ frame, status, accidents = [] }: DetectionPanelProps) => {
  const badge  = STATUS_BADGE[status]
  const dets   = frame?.detections ?? []
  const plates = dets.filter((d) => d.plate)

  return (
    <section className="space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          AI Detection
        </p>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {/* Accident alerts */}
      {accidents.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold text-red-500 uppercase tracking-[0.08em]">
            ⚠ Collision Detected
          </p>
          {accidents.map((a, i) => <AccidentRow key={i} acc={a} />)}
        </div>
      )}

      {/* Counts when live */}
      {status === 'live' && (
        <div className="flex gap-2">
          <div className="flex-1 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100 text-center">
            <p className="text-lg font-bold text-gray-900 tabular-nums">{dets.length}</p>
            <p className="text-[10px] text-gray-400">Detected</p>
          </div>
          <div className="flex-1 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100 text-center">
            <p className="text-lg font-bold text-[#008080] tabular-nums">{plates.length}</p>
            <p className="text-[10px] text-gray-400">Plates</p>
          </div>
        </div>
      )}

      {/* State messages */}
      {status === 'live' && dets.length === 0 && (
        <p className="text-xs text-gray-400 text-center py-3">No vehicles in frame</p>
      )}
      {status !== 'live' && status !== 'off' && (
        <p className="text-xs text-gray-400 text-center py-3">
          {status === 'connecting' ? 'Starting detection pipeline…' : 'Detection unavailable'}
        </p>
      )}
      {status === 'off' && (
        <p className="text-xs text-gray-400 text-center py-3">
          Toggle detection to start AI analysis
        </p>
      )}

      {/* Detection list */}
      <div className="space-y-1.5">
        {dets.map((d, i) => <DetRow key={i} det={d} />)}
      </div>

      {frame && (
        <p className="text-[10px] text-gray-300 text-right tabular-nums">
          {new Date(frame.timestamp).toLocaleTimeString()}
        </p>
      )}
    </section>
  )
}

export default DetectionPanel
