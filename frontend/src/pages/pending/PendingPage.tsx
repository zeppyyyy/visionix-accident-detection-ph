import { useEffect, useRef, useState, useCallback } from 'react'
import {
  HourglassEmptyOutlined, CheckCircleOutlined, CancelOutlined,
  ArrowUpwardOutlined, PlaceOutlined, VideocamOutlined,
  DirectionsCarOutlined, RefreshOutlined,
} from '@mui/icons-material'
import {
  fetchPendingAccidents, reviewAccident, getSnapshotUrl,
  type StoredAccident, type ReviewAction,
} from '../../api/accidents'

const POLL_MS = 8_000

// ── helpers ───────────────────────────────────────────────────────────────────

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'medium' })

const ConfBar = ({ value, threshold }: { value: number; threshold: number }) => {
  const pct = Math.round(value * 100)
  const isNearConfirmed = value >= threshold * 0.9
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-gray-400">AI Confidence</span>
        <span className={`font-bold ${isNearConfirmed ? 'text-amber-600' : 'text-gray-600'}`}>
          {pct}%
        </span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isNearConfirmed ? 'bg-amber-400' : 'bg-gray-300'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[10px] text-gray-400">
        Needs {Math.round((threshold - value) * 100)}% more to auto-confirm
        ({Math.round(threshold * 100)}% threshold)
      </p>
    </div>
  )
}

// ── pending card ──────────────────────────────────────────────────────────────

const PendingCard = ({
  acc,
  onReviewed,
}: {
  acc: StoredAccident
  onReviewed: (id: number, action: ReviewAction) => void
}) => {
  const [busy,   setBusy]   = useState(false)
  const [imgErr, setImgErr] = useState(false)

  const act = async (action: ReviewAction) => {
    setBusy(true)
    try {
      await reviewAccident(acc.id, action)
      onReviewed(acc.id, action)
    } catch { /* keep card on error */ }
    finally { setBusy(false) }
  }

  return (
    <div className="bg-white rounded-xl border border-amber-100 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-amber-500 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <HourglassEmptyOutlined style={{ fontSize: 16 }} className="text-white" />
          <span className="text-sm font-bold text-white">Possible Accident</span>
          <span className="text-[10px] font-semibold bg-white/20 text-white px-2 py-0.5 rounded-full">
            Needs Verification
          </span>
        </div>
        <span className="text-[10px] text-amber-100 font-mono">#{acc.id}</span>
      </div>

      <div className="flex min-h-0">
        {/* Snapshot */}
        <div className="w-36 shrink-0 bg-gray-900 flex items-center justify-center">
          {acc.snapshot_path && !imgErr ? (
            <img
              src={getSnapshotUrl(acc.id, acc.snapshot_path)}
              alt="snapshot"
              className="w-full h-full object-cover"
              onError={() => setImgErr(true)}
            />
          ) : (
            <VideocamOutlined style={{ fontSize: 28 }} className="text-gray-600" />
          )}
        </div>

        {/* Details */}
        <div className="flex-1 px-4 py-3 space-y-3">
          {/* Meta */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <VideocamOutlined style={{ fontSize: 13 }} />
              {acc.camera_id}
            </span>
            {acc.zone_name && (
              <span className="flex items-center gap-1">
                <PlaceOutlined style={{ fontSize: 13 }} />
                {acc.zone_name}
              </span>
            )}
            <span className="font-mono">{fmtTime(acc.detected_at)}</span>
          </div>

          {/* Vehicles */}
          <div className="flex flex-wrap gap-2">
            {acc.vehicles.map((v, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 bg-amber-50 border border-amber-100
                  rounded-lg px-2.5 py-1.5"
              >
                <DirectionsCarOutlined style={{ fontSize: 13 }} className="text-amber-500" />
                <span className="text-xs font-semibold text-gray-800 capitalize">
                  {v.color ? `${v.color} ` : ''}{v.class}
                </span>
                {v.plate && (
                  <span className="text-[10px] font-mono font-bold text-[#008080]
                    bg-[#008080]/10 px-1.5 py-0.5 rounded">
                    {v.plate}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Confidence bar */}
          <ConfBar
            value={acc.confidence}
            threshold={acc.confirmed_threshold}
          />

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => act('confirm')}
              className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold
                bg-red-600 hover:bg-red-700 text-white rounded-lg px-3 py-2 transition-colors
                disabled:opacity-50"
            >
              <CheckCircleOutlined style={{ fontSize: 14 }} />
              Confirm Accident
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act('escalate')}
              className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold
                bg-orange-500 hover:bg-orange-600 text-white rounded-lg px-3 py-2 transition-colors
                disabled:opacity-50"
            >
              <ArrowUpwardOutlined style={{ fontSize: 14 }} />
              Escalate
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act('reject')}
              className="flex items-center justify-center gap-1.5 text-xs font-semibold
                text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200
                rounded-lg px-3 py-2 transition-colors disabled:opacity-50"
            >
              <CancelOutlined style={{ fontSize: 14 }} />
              Reject
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── page ──────────────────────────────────────────────────────────────────────

export const PendingPage = () => {
  const [accidents,   setAccidents]   = useState<StoredAccident[]>([])
  const [loading,     setLoading]     = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const intervalRef                   = useRef<ReturnType<typeof setInterval>>()

  const load = useCallback(async () => {
    try {
      const data = await fetchPendingAccidents(100)
      setAccidents(Array.isArray(data) ? data : [])
      setLastUpdated(new Date())
    } catch { /* keep old data */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    load()
    intervalRef.current = setInterval(load, POLL_MS)
    return () => clearInterval(intervalRef.current)
  }, [load])

  const handleReviewed = useCallback((id: number, _action: ReviewAction) => {
    setAccidents((prev) => prev.filter((a) => a.id !== id))
  }, [])

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <HourglassEmptyOutlined style={{ fontSize: 20 }} className="text-amber-500" />
            Pending Review
            {accidents.length > 0 && (
              <span className="text-xs font-bold bg-amber-100 text-amber-700 border
                border-amber-200 px-2 py-0.5 rounded-full">
                {accidents.length}
              </span>
            )}
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Low-confidence events awaiting human verification
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-[10px] text-gray-400 font-mono">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={load}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-500
              hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5
              transition-colors"
          >
            <RefreshOutlined style={{ fontSize: 14 }} />
            Refresh
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-12 flex items-center justify-center">
          <p className="text-xs text-gray-400">Loading…</p>
        </div>
      ) : accidents.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-2 text-center">
          <HourglassEmptyOutlined style={{ fontSize: 40 }} className="text-gray-200" />
          <p className="text-sm font-medium text-gray-400">No pending events</p>
          <p className="text-xs text-gray-300">
            Medium-confidence detections will appear here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {accidents.map((a) => (
            <PendingCard key={a.id} acc={a} onReviewed={handleReviewed} />
          ))}
        </div>
      )}
    </div>
  )
}

export default PendingPage
