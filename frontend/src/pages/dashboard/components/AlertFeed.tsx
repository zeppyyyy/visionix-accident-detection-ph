import { useState, useEffect } from 'react'
import {
  WarningAmberOutlined, VideocamOutlined, PlaceOutlined,
  CheckCircleOutlined, LocalShippingOutlined, ClearOutlined, ThumbDownOutlined,
} from '@mui/icons-material'
import type { StoredAccident } from '../../../api/accidents'
import { reviewAccident, getSnapshotUrl, getClipUrl } from '../../../api/accidents'

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { timeStyle: 'short' })

const vehicleDesc = (acc: StoredAccident) =>
  acc.vehicle_types.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' vs ') ||
  'Confirmed accident'

interface AlertFeedProps {
  accidents:  StoredAccident[]
  onViewAll?: () => void
  onResolved?: (id: number) => void
}

export const AlertFeed = ({ accidents, onViewAll, onResolved }: AlertFeedProps) => {
  const [acting,   setActing]   = useState<number | null>(null)
  const [imgErr,   setImgErr]   = useState(false)
  const [videoErr, setVideoErr] = useState(false)

  const latestId = accidents[0]?.id
  useEffect(() => { setImgErr(false); setVideoErr(false) }, [latestId])

  const act = async (id: number, action: 'dispatch' | 'clear' | 'reject') => {
    setActing(id)
    try {
      await reviewAccident(id, action)
      onResolved?.(id)
    } catch {
      /* silently ignore — next poll will refresh */
    } finally {
      setActing(null)
    }
  }

  if (accidents.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 py-8 text-center">
        <CheckCircleOutlined style={{ fontSize: 32 }} className="text-green-300" />
        <p className="text-xs font-medium text-gray-500">All clear</p>
        <p className="text-[11px] text-gray-300">No active alerts at this time.</p>
      </div>
    )
  }

  const [latest, ...rest] = accidents

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal flex flex-col gap-2 -mx-1 px-1">

      {/* ── Prominent live alert card ── */}
      <div className="shrink-0 rounded-xl bg-red-50 border border-red-200 p-3">
        <div className="flex items-center gap-1.5 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shrink-0" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-red-500">
            Live Alert
          </span>
          <span className="ml-auto text-[10px] text-red-400 tabular-nums">
            {fmtTime(latest.detected_at)}
          </span>
        </div>

        <p className="text-sm font-semibold text-gray-800 leading-snug capitalize mb-1 truncate">
          {vehicleDesc(latest)}
        </p>

        {/* Clip or snapshot preview */}
        {(latest.clip_path || latest.snapshot_path) && (
          <div className="mb-2.5 -mx-3 rounded-lg overflow-hidden bg-black">
            {latest.clip_path && !videoErr ? (
              <video
                key={latest.clip_path}
                src={getClipUrl(latest.id, latest.clip_path)}
                muted
                autoPlay
                loop
                playsInline
                className="w-full max-h-32 object-cover"
                onError={() => setVideoErr(true)}
              />
            ) : latest.snapshot_path && !imgErr ? (
              <img
                src={getSnapshotUrl(latest.id, latest.snapshot_path)}
                alt="Accident"
                className="w-full max-h-32 object-cover"
                onError={() => setImgErr(true)}
              />
            ) : null}
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap mb-2.5">
          <span className="text-[10px] text-gray-500 flex items-center gap-0.5">
            <VideocamOutlined style={{ fontSize: 10 }} />
            {latest.camera_id}
          </span>
          {latest.zone_name && (
            <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
              <PlaceOutlined style={{ fontSize: 10 }} />
              {latest.zone_name}
            </span>
          )}
          <span className="text-[10px] text-red-500 font-semibold">
            {Math.round(latest.confidence * 100)}% confidence
          </span>
        </div>

        {/* Primary action */}
        <button
          type="button"
          disabled={acting === latest.id}
          onClick={() => act(latest.id, 'dispatch')}
          className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold
            bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white
            py-1.5 rounded-lg transition-colors mb-1.5"
        >
          <LocalShippingOutlined style={{ fontSize: 13 }} />
          Dispatch
        </button>

        {/* Secondary actions */}
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={acting === latest.id}
            onClick={() => act(latest.id, 'clear')}
            className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold
              bg-white hover:bg-gray-50 disabled:opacity-50 text-gray-600
              border border-gray-200 py-1.5 rounded-lg transition-colors"
          >
            <ClearOutlined style={{ fontSize: 12 }} />
            Clear
          </button>
          <button
            type="button"
            disabled={acting === latest.id}
            onClick={() => act(latest.id, 'reject')}
            title="Mark as false positive — model will learn from this"
            className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold
              bg-white hover:bg-red-50 disabled:opacity-50 text-red-400
              border border-red-200 py-1.5 rounded-lg transition-colors"
          >
            <ThumbDownOutlined style={{ fontSize: 12 }} />
            Reject
          </button>
        </div>
      </div>

      {/* ── Remaining alerts list ── */}
      {rest.length > 0 && (
        <div className="space-y-px">
          {rest.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={onViewAll}
              className="w-full flex items-start gap-3 px-2 py-2.5 rounded-lg hover:bg-gray-50
                transition-colors text-left"
            >
              <div className="w-0.5 self-stretch rounded-full shrink-0 mt-0.5 mb-0.5 bg-red-400" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                  <span className="text-[10px] font-semibold text-gray-400 bg-gray-100
                    px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5">
                    <VideocamOutlined style={{ fontSize: 10 }} />
                    {a.camera_id}
                  </span>
                  {a.zone_name && (
                    <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                      <PlaceOutlined style={{ fontSize: 10 }} />
                      {a.zone_name}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-700 leading-snug truncate capitalize">
                  {vehicleDesc(a)}
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  {Math.round(a.confidence * 100)}% confidence
                </p>
              </div>
              <span className="text-[10px] text-gray-400 shrink-0 mt-0.5 tabular-nums">
                {fmtTime(a.detected_at)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default AlertFeed
