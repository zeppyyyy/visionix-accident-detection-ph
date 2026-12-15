import { useEffect, useRef, useState } from 'react'
import { WarningAmberOutlined, CloseOutlined } from '@mui/icons-material'
import { useRecentAccidents } from '../contexts/DetectionContext'
import type { RecentAccident } from '../contexts/DetectionContext'

const DISMISS_MS = 10_000

export const AccidentAlert = () => {
  const recentAccidents         = useRecentAccidents()
  const [visible, setVisible]   = useState<RecentAccident | null>(null)
  const lastTimestampRef        = useRef<string>('')
  const timerRef                = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    // Only toast for confirmed accidents
    const confirmed = recentAccidents.filter((a) => a.event.status === 'confirmed')
    if (confirmed.length === 0) return

    const latest = confirmed[0]
    if (latest.timestamp === lastTimestampRef.current) return

    lastTimestampRef.current = latest.timestamp
    setVisible(latest)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setVisible(null), DISMISS_MS)

    return () => clearTimeout(timerRef.current)
  }, [recentAccidents])

  if (!visible) return null

  const { event, cameraId, timestamp } = visible
  const vehicleDesc = event.vehicles
    .map((v) => [v.color, v.class].filter(Boolean).join(' '))
    .join(' vs ')

  return (
    <div
      role="alert"
      className="fixed top-4 right-4 z-[9999] flex items-start gap-3
        bg-red-600 text-white rounded-xl shadow-2xl px-4 py-3.5 max-w-xs w-full
        animate-slide-in-right"
    >
      <WarningAmberOutlined style={{ fontSize: 22 }} className="shrink-0 mt-0.5 animate-pulse" />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold leading-tight">Confirmed Accident</p>
        <p className="text-xs text-red-200 mt-0.5 truncate capitalize">{vehicleDesc}</p>
        {event.zone_name && (
          <p className="text-[10px] text-red-300 mt-0.5">{event.zone_name}</p>
        )}
        <p className="text-[10px] text-red-300 mt-1 font-mono">
          {cameraId} · {new Date(timestamp).toLocaleTimeString()}
        </p>
        {event.vehicles.some((v) => v.plate) && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {event.vehicles.filter((v) => v.plate).map((v, i) => (
              <span key={i} className="text-[10px] font-mono font-bold bg-white/20 px-1.5 py-0.5 rounded">
                {v.plate}
              </span>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setVisible(null)}
        className="text-red-200 hover:text-white transition-colors shrink-0 mt-0.5"
        aria-label="Dismiss"
      >
        <CloseOutlined style={{ fontSize: 16 }} />
      </button>
    </div>
  )
}

export default AccidentAlert
