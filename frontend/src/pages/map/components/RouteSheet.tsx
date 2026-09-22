import {
  CloseOutlined,
  NavigationOutlined,
  AccessTimeOutlined,
  StraightenOutlined,
  ReportProblemOutlined,
} from '@mui/icons-material'
import type { MapIncident } from '../data'
import type { RouteMeta } from '../hooks/useMapRoute'

interface RouteSheetProps {
  incident: MapIncident
  routeLoading: boolean
  routeMeta: RouteMeta | null
  progress: number // 0–1 along simulated route
  onClose: () => void
}

const SEV = {
  critical: { badge: 'text-red-500 bg-red-50 border-red-200',    dot: 'bg-red-500',    icon: 'bg-red-500',    label: 'CRITICAL' },
  warning:  { badge: 'text-amber-600 bg-amber-50 border-amber-200', dot: 'bg-amber-500', icon: 'bg-amber-500', label: 'WARNING'  },
  resolved: { badge: 'text-gray-500 bg-gray-100 border-gray-200',  dot: 'bg-gray-400',  icon: 'bg-gray-400',  label: 'RESOLVED' },
}

const fmtDist = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`

const fmtETA = (secs: number, progress: number) => {
  const rem = Math.max(0, secs * (1 - progress))
  if (rem < 60) return '< 1 min'
  return `${Math.round(rem / 60)} min`
}

export const RouteSheet = ({ incident, routeLoading, routeMeta, progress, onClose }: RouteSheetProps) => {
  const s = SEV[incident.severity]
  const arrived = progress >= 0.98

  return (
    <div className="bg-white overflow-hidden sheet-slide-up
      border-t border-gray-200/70 rounded-t-2xl
      lg:rounded-2xl lg:border lg:border-gray-200/70
      shadow-[0_-2px_16px_rgba(0,0,0,0.06),0_4px_20px_rgba(0,0,0,0.08)]">

      {/* Drag handle */}
      <div className="flex justify-center pt-2.5">
        <div className="w-8 h-1 rounded-full bg-gray-200" />
      </div>

      <div className="px-5 py-3.5">

        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${s.icon}`}>
              <ReportProblemOutlined style={{ fontSize: 16 }} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-gray-900 text-sm font-semibold leading-tight">{incident.title}</h3>
                <span className={`text-[9px] font-bold px-1.5 py-px rounded-sm border tracking-wide ${s.badge}`}>
                  {s.label}
                </span>
              </div>
              <p className="text-gray-400 text-[11px] mt-0.5">{incident.camera} · {incident.time}</p>
            </div>
          </div>
          <button
            type="button"
            title="Close"
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors shrink-0 mt-0.5"
          >
            <CloseOutlined style={{ fontSize: 13 }} />
          </button>
        </div>

        {/* Origin → Destination */}
        <div className="flex items-stretch gap-3 mb-4">
          {/* Connector */}
          <div className="flex flex-col items-center pt-0.5 pb-0.5 shrink-0 w-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-gray-800 border-2 border-[#008080] shrink-0" />
            <div className="flex-1 w-px bg-gray-200 my-1" />
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.dot}`} />
          </div>
          {/* Labels */}
          <div className="flex-1 flex flex-col justify-between">
            <div className="flex items-baseline justify-between">
              <span className="text-gray-600 text-xs font-medium">Dispatch Center</span>
              <span className="text-gray-400 text-[10px]">Origin</span>
            </div>
            <div className="flex items-baseline justify-between mt-2.5">
              <span className="text-gray-800 text-xs font-semibold">{incident.title}</span>
              <span className="text-gray-400 text-[10px]">{incident.camera}</span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        {!routeLoading && routeMeta && (
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden mb-4">
            <div
              className="route-progress-fill"
              style={{ '--fill': `${Math.round(progress * 100)}%` } as React.CSSProperties}
            />
          </div>
        )}

        {/* Stats + action row */}
        <div className="flex items-center gap-2 flex-wrap">
          {routeLoading ? (
            <div className="flex items-center gap-1.5 text-gray-400 text-xs">
              <div className="w-3 h-3 rounded-full border-2 border-gray-200 border-t-[#008080] animate-spin shrink-0" />
              Calculating route…
            </div>
          ) : routeMeta ? (
            <>
              {/* Distance */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
                <StraightenOutlined style={{ fontSize: 12 }} className="text-gray-400" />
                <span className="text-gray-700 text-xs font-medium">{fmtDist(routeMeta.distance)}</span>
              </div>

              {/* ETA */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
                <AccessTimeOutlined style={{ fontSize: 12 }} className="text-gray-400" />
                <span className="text-gray-700 text-xs font-medium">{fmtETA(routeMeta.duration, progress)}</span>
              </div>

              {/* Status */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                arrived
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-teal-50 border-teal-200 text-[#008080]'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${arrived ? 'bg-emerald-500' : 'bg-[#008080] animate-pulse'}`} />
                {arrived ? 'Arrived' : 'En Route'}
              </div>
            </>
          ) : null}

          {/* Dispatch CTA */}
          <button
            type="button"
            className="ml-auto flex items-center gap-1.5 px-4 py-1.5 bg-gray-900 hover:bg-gray-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm shrink-0"
          >
            <NavigationOutlined style={{ fontSize: 13 }} />
            Dispatch Unit
          </button>
        </div>

      </div>
    </div>
  )
}

export default RouteSheet
