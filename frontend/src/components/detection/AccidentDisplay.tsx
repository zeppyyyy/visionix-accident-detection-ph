// Shared accident/clip display helpers — extracted from AlertsPage so any page
// that lists or replays accident events (AlertsPage's "All Accidents" tab,
// ClipsPage) uses the exact same status styling, formatting, and detail content
// instead of drifting copies.
import { useState } from 'react'
import { DirectionsCarOutlined } from '@mui/icons-material'
import { getClipUrl, getSnapshotUrl, type StoredAccident } from '../../api/accidents'
import { StatusBadge } from '../ui/StatusBadge'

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

// ── accident detail content ───────────────────────────────────────────────────

// A clip that is still null this long after detection is not "processing" any more.
const CLIP_PROCESSING_WINDOW_MS = 10 * 60_000

/**
 * Video + status/vehicle-info content for one accident event. Container-
 * agnostic on purpose — it renders no overlay/backdrop/close-button chrome
 * of its own, so the same content works inside Sheet (Clips) or a plain
 * inline panel (Alerts' master-detail). The wrapper owns open/close.
 */
export const AccidentDetailContent = ({
  acc, autoPlay = true,
}: {
  acc:       StoredAccident
  autoPlay?: boolean
}) => {
  const [failedClip, setFailedClip] = useState<string | null>(null)
  const videoErr = !!acc.clip_path && failedClip === acc.clip_path
  const showVideo = !!acc.clip_path && !videoErr
  const hasSnapshot = !!acc.snapshot_path
  const isRecent = Date.now() - new Date(acc.detected_at).getTime() < CLIP_PROCESSING_WINDOW_MS

  return (
    <div className="bg-[#111] rounded-2xl overflow-hidden">
      {/* Video */}
      <div className="relative aspect-video bg-black">
        {showVideo ? (
          <video
            key={acc.clip_path}
            src={getClipUrl(acc.id, acc.clip_path!)}
            controls
            autoPlay={autoPlay}
            preload={autoPlay ? undefined : 'metadata'}
            playsInline
            onError={() => setFailedClip(acc.clip_path)}
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : (
          <>
            {hasSnapshot && (
              <img
                src={getSnapshotUrl(acc.id, acc.snapshot_path!)}
                alt="Snapshot"
                className="absolute inset-0 w-full h-full object-contain"
              />
            )}
            {(videoErr || isRecent || !hasSnapshot) && (
              <div className={hasSnapshot
                ? 'absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/60 rounded-full px-2.5 py-1'
                : 'absolute inset-0 flex items-center justify-center gap-2'}
              >
                {videoErr ? (
                  <span className={hasSnapshot ? 'text-[11px] text-white/70' : 'text-sm text-white/30'}>
                    Clip unavailable
                  </span>
                ) : isRecent ? (
                  <>
                    <div className={`border border-white/30 border-t-white/70 rounded-full animate-spin ${
                      hasSnapshot ? 'w-3 h-3' : 'w-4 h-4'
                    }`} />
                    <span className={hasSnapshot ? 'text-[11px] text-white/70' : 'text-sm text-white/30'}>
                      Clip processing…
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-white/30">No media available</span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Info */}
      <div className="px-4 py-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <StatusBadge status={acc.status} />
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
  )
}
