// Shared accident/clip display helpers — extracted from AlertsPage so any page
// that lists or replays accident events (AlertsPage's "All Accidents" tab,
// ClipsPage) uses the exact same status styling, formatting, and player modal
// instead of drifting copies.
import { useEffect } from 'react'
import { CloseOutlined, DirectionsCarOutlined } from '@mui/icons-material'
import { getClipUrl, getSnapshotUrl, type StoredAccident } from '../../api/accidents'

// ── formatting ────────────────────────────────────────────────────────────────

export const vehicleTitle = (acc: StoredAccident): string => {
  const parts = acc.vehicles
    .map((v) => [v.color, v.class].filter(Boolean).join(' '))
    .filter(Boolean)
  return parts.join(' · ') || 'Vehicle Collision'
}

export const timeAgo = (iso: string): string => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (m < 1)  return 'Just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export const fmtAbsolute = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'medium' })

export const matchesSearch = (acc: StoredAccident, q: string): boolean => {
  if (!q) return true
  const lq = q.toLowerCase()
  return (
    acc.camera_id.toLowerCase().includes(lq) ||
    (acc.zone_name?.toLowerCase().includes(lq) ?? false) ||
    acc.vehicles.some(
      (v) =>
        v.class.toLowerCase().includes(lq) ||
        (v.color?.toLowerCase().includes(lq) ?? false) ||
        (v.plate?.toLowerCase().includes(lq) ?? false),
    )
  )
}

// ── status styling ───────────────────────────────────────────────────────────

export const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  confirmed:  { label: 'Confirmed',  cls: 'bg-green-50 text-green-700 border-green-200'  },
  dispatched: { label: 'Dispatched', cls: 'bg-blue-50 text-blue-700 border-blue-200'    },
  escalated:  { label: 'Escalated',  cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  pending:    { label: 'Pending',    cls: 'bg-amber-50 text-amber-700 border-amber-200'  },
  cleared:    { label: 'Cleared',    cls: 'bg-gray-50 text-gray-500 border-gray-200'    },
  rejected:   { label: 'Rejected',   cls: 'bg-red-50 text-red-600 border-red-200'       },
}

// ── vehicle chips ─────────────────────────────────────────────────────────────

export const VehicleChips = ({ vehicles }: { vehicles: StoredAccident['vehicles'] }) => (
  <div className="flex flex-wrap gap-1.5">
    {vehicles.map((v, i) => (
      <div
        key={i}
        className="flex items-center gap-1 bg-white border border-gray-200 rounded
          px-2 py-1 text-xs"
      >
        <DirectionsCarOutlined style={{ fontSize: 11 }} className="text-gray-400" />
        <span className="font-medium text-gray-700 capitalize">
          {[v.color, v.class].filter(Boolean).join(' ')}
        </span>
        {v.plate && (
          <span className="ml-0.5 font-mono font-bold text-[10px] text-[#008080]
            bg-[#008080]/10 px-1 py-0.5 rounded">
            {v.plate}
          </span>
        )}
      </div>
    ))}
  </div>
)

// ── clip viewer modal ─────────────────────────────────────────────────────────

export const ClipViewer = ({ acc, onClose }: { acc: StoredAccident; onClose: () => void }) => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const sty = STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#111] rounded-2xl overflow-hidden shadow-2xl w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Video */}
        <div className="relative aspect-video bg-black">
          <button
            type="button"
            title="Close"
            onClick={onClose}
            className="absolute top-3 right-3 z-10 w-8 h-8 bg-black/60 rounded-full
              flex items-center justify-center text-white/70 hover:text-white
              hover:bg-black/80 transition-colors"
          >
            <CloseOutlined style={{ fontSize: 16 }} />
          </button>
          {acc.clip_path ? (
            <video
              src={getClipUrl(acc.id, acc.clip_path)}
              controls
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-contain"
            />
          ) : (
            acc.snapshot_path ? (
              <img
                src={getSnapshotUrl(acc.id, acc.snapshot_path)}
                alt="Snapshot"
                className="absolute inset-0 w-full h-full object-contain"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-white/30 text-sm">No media available</span>
              </div>
            )
          )}
        </div>

        {/* Info */}
        <div className="px-4 py-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${sty.cls}`}>
                {sty.label}
              </span>
              <span className="text-[10px] text-gray-500 font-mono">#{acc.id}</span>
              <span className="text-[10px] text-gray-400">{fmtAbsolute(acc.detected_at)}</span>
            </div>
            <p className="text-white text-sm font-semibold capitalize">
              {vehicleTitle(acc)}
            </p>
            <p className="text-gray-400 text-xs mt-0.5">
              {acc.camera_id}{acc.zone_name ? ` · ${acc.zone_name}` : ''}
              {' · '}{Math.round(acc.confidence * 100)}% confidence
            </p>
          </div>
          <VehicleChips vehicles={acc.vehicles} />
        </div>
      </div>
    </div>
  )
}
