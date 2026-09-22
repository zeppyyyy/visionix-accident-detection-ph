import { useEffect, useState } from 'react'
import {
  WarningAmberOutlined, CloseOutlined, VideocamOutlined,
} from '@mui/icons-material'
import type { MonitoringAlert } from '../hooks/useMonitoringAlerts'

interface AlertToastProps {
  toast:     MonitoringAlert | null
  onDismiss: () => void
  onView:    (camera: string) => void
}

export const ActiveAlertBanner = ({ toast, onDismiss, onView }: AlertToastProps) => {
  const [visible, setVisible] = useState(false)

  // Trigger slide-in whenever a new toast arrives
  useEffect(() => {
    if (toast) {
      setVisible(false)
      // small delay so the exit transition plays if swapping alerts
      const id = setTimeout(() => setVisible(true), 30)
      return () => clearTimeout(id)
    } else {
      setVisible(false)
    }
  }, [toast?.id])  // eslint-disable-line react-hooks/exhaustive-deps

  if (!toast) return null

  return (
    <div
      className={`
        fixed top-20 left-1/2 -translate-x-1/2 z-[300]
        transition-all duration-300 ease-out pointer-events-auto
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3'}
      `}
    >
      <div className="flex items-center gap-3 bg-red-600 text-white
        px-4 py-3 rounded-2xl shadow-2xl border border-red-500/40
        min-w-72 max-w-sm backdrop-blur-sm">

        <WarningAmberOutlined
          style={{ fontSize: 20 }}
          className="shrink-0 animate-pulse"
        />

        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-red-200 leading-none mb-0.5">
            Accident Detected
          </p>
          <p className="text-sm font-semibold leading-tight truncate capitalize">
            {toast.type}
          </p>
          <p className="text-[11px] text-red-200 flex items-center gap-1 mt-0.5">
            <VideocamOutlined style={{ fontSize: 11 }} />
            {toast.camera}
          </p>
        </div>

        <button
          type="button"
          onClick={() => { onView(toast.camera); onDismiss() }}
          className="shrink-0 text-xs font-semibold bg-white/20 hover:bg-white/30
            px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap"
        >
          View
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-red-200 hover:text-white transition-colors"
          aria-label="Dismiss alert"
        >
          <CloseOutlined style={{ fontSize: 16 }} />
        </button>
      </div>
    </div>
  )
}

export default ActiveAlertBanner
