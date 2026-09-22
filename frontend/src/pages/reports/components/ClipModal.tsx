import { useEffect } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import type { IncidentRecord, Severity } from '../data'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const SEV_PILL: Record<Severity, string> = {
  critical: 'bg-red-50 text-red-500 border-red-200',
  warning:  'bg-yellow-50 text-yellow-600 border-yellow-200',
  resolved: 'bg-[#008080]/10 text-[#008080] border-[#008080]/20',
}

interface ClipModalProps {
  incident: IncidentRecord
  onClose:  () => void
}

export const ClipModal = ({ incident, onClose }: ClipModalProps) => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#111] rounded-2xl overflow-hidden shadow-2xl w-full max-w-2xl message-enter"
        onClick={(e) => e.stopPropagation()}
      >

        {/* ── Video player area ─────────────────────────────────── */}
        <div className="relative aspect-video bg-gray-900 overflow-hidden">

          {/* Close top-right */}
          <button
            type="button"
            title="Close"
            onClick={onClose}
            className="absolute top-3 right-3 z-10 w-8 h-8 bg-black/60 backdrop-blur-sm rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-black/80 transition-colors"
          >
            <CloseIcon style={{ fontSize: 16 }} />
          </button>

          {/* Video player */}
          <video
            src={`${BASE}/api/v1/accidents/${incident.id}/clip`}
            controls
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-contain"
          />
        </div>

        {/* ── Info panel ────────────────────────────────────────── */}
        <div className="p-4 space-y-4">

          {/* Incident summary */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono text-gray-500">{incident.id}</span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${SEV_PILL[incident.severity]}`}>
                  {incident.severity}
                </span>
              </div>
              <p className="text-white font-semibold text-sm">{incident.title}</p>
              <p className="text-gray-400 text-xs mt-0.5">{incident.zone} · {incident.date}</p>
            </div>
            <div className="text-right shrink-0 ml-4">
              <p className="text-[10px] text-gray-500 mb-0.5">Response time</p>
              <p className="text-white font-semibold">
                {incident.responseMin > 0 ? `${incident.responseMin.toFixed(1)} min` : '—'}
              </p>
            </div>
          </div>

          {/* Detected plates */}
          <div>
            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-2">
              Detected Plate Numbers
            </p>
            {incident.plates.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {incident.plates.map((plate) => (
                  <span
                    key={plate}
                    className="font-mono text-sm font-black bg-white text-gray-900 px-3 py-1.5 rounded border-2 border-gray-200 tracking-widest shadow"
                  >
                    {plate}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-xs">No plate numbers detected</p>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}

export default ClipModal
