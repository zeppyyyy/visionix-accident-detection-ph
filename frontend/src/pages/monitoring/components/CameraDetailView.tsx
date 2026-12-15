import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import {
  EditOutlined, DeleteOutlined, CheckOutlined, CloseOutlined,
  FiberManualRecord, RouterOutlined, ReportProblemOutlined,
  ArrowBackOutlined, FullscreenOutlined, WifiOutlined,
} from '@mui/icons-material'
import { useDevices }                       from '../../../contexts/DeviceContext'
import { useDetection }                    from '../../../contexts/DetectionContext'
import { deleteCamera, getCameraStreamUrl, getCameraWebrtcUrl } from '../../../api/devices'
import { useAuth } from '../../../contexts/AuthContext'
import { WhepPlayer } from '../../../components/WhepPlayer'
import { DetectionOverlay }                from '../../../components/detection/DetectionOverlay'
import { DetectionPanel }      from '../../../components/detection/DetectionPanel'
import type { MonitoringAlert } from '../hooks/useMonitoringAlerts'

interface CameraDetailViewProps {
  camera:   string
  onClose:  () => void
  onRemove: (camera: string) => void
  alerts?:  MonitoringAlert[]
}

const STATUS_STYLE = {
  online:   { pill: 'text-green-700 bg-green-50 border border-green-200',  dot: 'bg-green-500',  label: 'Online'   },
  offline:  { pill: 'text-red-600 bg-red-50 border border-red-200',        dot: 'bg-red-500',    label: 'Offline'  },
  degraded: { pill: 'text-amber-700 bg-amber-50 border border-amber-200',  dot: 'bg-amber-500',  label: 'Degraded' },
} as const

const Row = ({ icon, label, value }: { icon: ReactNode; label: string; value: string }) => (
  <div className="flex items-center justify-between">
    <span className="text-xs text-gray-400 flex items-center gap-1.5">{icon}{label}</span>
    <span className="text-xs font-medium text-gray-700 font-mono">{value}</span>
  </div>
)

export const CameraDetailView = ({ camera, onClose, onRemove, alerts = [] }: CameraDetailViewProps) => {
  const { hasRole } = useAuth()
  const { cameras, refresh } = useDevices()
  const cam = cameras.find((c) => c.id === camera)

  const [editing,       setEditing]       = useState(false)
  const [editValue,     setEditValue]     = useState(cam?.display_name ?? camera)
  const [displayName,   setDisplayName]   = useState(cam?.display_name ?? camera)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting,      setDeleting]      = useState(false)
  const [deleteError,   setDeleteError]   = useState<string | null>(null)
  const [streamLoaded,  setStreamLoaded]  = useState(false)
  const [streamErrored, setStreamErrored] = useState(false)
  const [webrtcFailed,  setWebrtcFailed]  = useState(false)   // LAN-only path; falls back to MJPEG if unreachable

  const handleDelete = async () => {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteCamera(camera)
      await refresh()
      onRemove(camera)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to remove camera')
      setDeleting(false)
    }
  }

  const { status: detStatus, lastFrame } = useDetection(camera)

  const status   = (cam?.status ?? 'online') as keyof typeof STATUS_STYLE
  const styleKey = status in STATUS_STYLE ? status : 'online'
  const c        = STATUS_STYLE[styleKey]
  const proxyUrl = getCameraStreamUrl(camera)

  // `cam.status` only reflects the backend's RTSP connection to the camera — the
  // viewer's own WebRTC/MJPEG connection can drop for its own reasons (a brief network
  // hiccup, a WHEP session timing out) with the camera itself never going offline, so
  // a reset keyed only on that status transition misses most real-world recoveries.
  // Instead, retry on a timer whenever the view is actually stuck in "No Signal."
  useEffect(() => {
    if (!streamErrored) return
    const id = setInterval(() => {
      setStreamErrored(false)
      setWebrtcFailed(false)
      setStreamLoaded(false)
    }, 8000)
    return () => clearInterval(id)
  }, [streamErrored])

  const camAlerts = alerts.filter((a) => a.camera === cam?.display_name || a.camera === camera)
  const hasAlert  = camAlerts.length > 0

  const saveName = () => {
    setDisplayName(editValue.trim() || cam?.display_name || camera)
    setEditing(false)
  }

  return (
    <div className="flex-1 flex gap-3 min-h-0 card-enter anim-delay-0">

      {/* ── Feed column ── */}
      <div className="flex-[2] flex flex-col min-h-0 gap-2">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 shrink-0 h-8">
          <button
            type="button"
            title="Back to grid"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 transition-colors"
          >
            <ArrowBackOutlined style={{ fontSize: 15 }} />
            <span>All cameras</span>
          </button>
          <span className="text-gray-300 text-xs">/</span>
          <span className="text-xs font-semibold text-gray-800">{displayName}</span>
          <div className="flex-1" />
          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${c.pill}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
            {c.label}
          </span>
        </div>

        {/* Feed */}
        <div className="flex-1 relative bg-[#141414] rounded-xl overflow-hidden min-h-0">

          {/* Low-latency WebRTC via the local MediaMTX relay — LAN only for now */}
          {cam && !streamErrored && !webrtcFailed && (
            <WhepPlayer
              key={camera}
              whepUrl={getCameraWebrtcUrl(camera)}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${streamLoaded ? 'opacity-100' : 'opacity-0'}`}
              onLoadStart={() => setStreamLoaded(true)}
              onLoad={() => setStreamLoaded(true)}
              onError={() => { setStreamLoaded(false); setWebrtcFailed(true) }}
            />
          )}

          {/* Backend MJPEG proxy — fallback when WebRTC can't be reached (e.g. over the tunnel) */}
          {cam && !streamErrored && webrtcFailed && (
            <img
              src={proxyUrl}
              alt={displayName}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${streamLoaded ? 'opacity-100' : 'opacity-0'}`}
              onLoadStart={() => setStreamLoaded(true)}
              onLoad={() => setStreamLoaded(true)}
              onError={() => { setStreamLoaded(false); setStreamErrored(true) }}
            />
          )}

          {/* Connecting spinner for detail view */}
          {cam && !streamLoaded && !streamErrored && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none">
              <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-white/50 animate-spin" />
              <span className="text-[10px] font-medium text-white/30 tracking-wide">Connecting…</span>
            </div>
          )}

          {/* AI detection overlay (canvas) */}
          {lastFrame && (
            <DetectionOverlay
              detections={lastFrame.detections}
              frameSize={lastFrame.frame_size}
              accidents={lastFrame.accidents ?? []}
            />
          )}

          {/* LIVE / OFFLINE badge */}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5
            bg-black/60 backdrop-blur-sm rounded-full px-2.5 py-1">
            <FiberManualRecord
              className={status === 'offline' ? 'text-gray-500' : 'text-red-500 animate-pulse'}
              style={{ fontSize: 8 }}
            />
            <span className="text-white text-[10px] font-semibold">
              {status === 'offline' ? 'OFFLINE' : 'LIVE'}
            </span>
          </div>

          {/* Alert badge */}
          {hasAlert && (
            <div className="absolute top-3 left-[4.5rem] z-10 flex items-center gap-1
              bg-red-500 rounded-full px-2.5 py-1">
              <span className="text-white text-[10px] font-bold">ALERT</span>
            </div>
          )}

          {/* AI detection status — always visible, no toggle */}
          <div className="absolute bottom-8 left-0 right-0 z-10 flex items-center justify-center pointer-events-none">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm
              ${detStatus === 'live'       ? 'bg-[#008080]/80 text-white'
              : detStatus === 'connecting' ? 'bg-amber-500/80 text-white'
              : detStatus === 'error'      ? 'bg-red-500/80 text-white'
              :                             'bg-black/60 text-white/50'}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                detStatus === 'live'       ? 'bg-white animate-pulse'
                : detStatus === 'connecting' ? 'bg-amber-200 animate-pulse'
                : 'bg-white/40'}`} />
              {detStatus === 'live'
                ? `AI · ${lastFrame?.detections.length ?? 0} detected`
                : detStatus === 'connecting' ? 'AI connecting…'
                : detStatus === 'error'      ? 'AI error'
                :                             'AI starting…'}
            </div>
          </div>

          {/* Fullscreen button */}
          <button
            type="button"
            title="Fullscreen"
            className="absolute top-3 right-3 z-10 w-6 h-6 flex items-center justify-center
              bg-black/60 backdrop-blur-sm rounded-lg text-white/50 hover:text-white transition-colors"
          >
            <FullscreenOutlined style={{ fontSize: 15 }} />
          </button>

          {/* No Signal — stream errored or camera offline */}
          {(streamErrored || status === 'offline') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-red-500/40">
                No Signal
              </span>
              {streamErrored && status !== 'offline' && (
                <button
                  type="button"
                  onClick={() => { setStreamErrored(false); setStreamLoaded(false) }}
                  className="text-[10px] text-white/30 hover:text-white/60 underline transition-colors"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* No preview when camera record is missing entirely */}
          {!cam && !streamErrored && status !== 'offline' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-white/20">
                No Preview
              </span>
            </div>
          )}

          {/* Bottom strip */}
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-3 py-2
            bg-gradient-to-t from-black/60 to-transparent">
            <span className="text-white/35 text-[10px] font-mono truncate max-w-[60%]">
              {cam?.stream_url ?? '—'}
            </span>
            <span className="text-white/35 text-[10px]">
              {cam?.protocol?.toUpperCase() ?? '—'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Info panel ── */}
      <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm
        flex flex-col overflow-hidden min-w-0">

        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-gray-100 shrink-0">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter')  saveName()
                  if (e.key === 'Escape') setEditing(false)
                }}
                aria-label="Camera name"
                className="flex-1 text-sm font-semibold text-gray-900 border border-gray-300
                  rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#008080]"
              />
              <button type="button" title="Save" onClick={saveName}
                className="text-[#008080] hover:text-teal-700 transition-colors">
                <CheckOutlined style={{ fontSize: 16 }} />
              </button>
              <button type="button" title="Cancel"
                onClick={() => { setEditValue(displayName); setEditing(false) }}
                className="text-gray-400 hover:text-gray-600 transition-colors">
                <CloseOutlined style={{ fontSize: 16 }} />
              </button>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-semibold text-gray-900">{displayName}</h3>
                  <button type="button" title="Edit name" onClick={() => setEditing(true)}
                    className="text-gray-300 hover:text-gray-500 transition-colors">
                    <EditOutlined style={{ fontSize: 13 }} />
                  </button>
                </div>
                <span className="text-[11px] text-gray-400">
                  {cam?.zone_name ?? 'Unknown zone'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto scrollbar-thin-minimal px-4 py-3.5 space-y-5 min-h-0">

          {/* Active alerts */}
          {hasAlert && camAlerts.map((a) => (
            <div key={a.id} className="flex items-start gap-2.5 bg-red-50 border border-red-200
              rounded-lg px-3 py-2.5">
              <ReportProblemOutlined style={{ fontSize: 14 }} className="text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-red-700">Active Alert</p>
                <p className="text-[11px] text-red-500 mt-0.5">{a.type}</p>
              </div>
            </div>
          ))}

          {/* Stream info */}
          {cam && (
            <section>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em] mb-3">
                Stream
              </p>
              <div className="space-y-2.5">
                <Row icon={<WifiOutlined style={{ fontSize: 12 }} />}     label="Protocol" value={cam.protocol.toUpperCase()} />
                <Row icon={<RouterOutlined style={{ fontSize: 12 }} />}   label="URL"      value={cam.stream_url.length > 30 ? cam.stream_url.slice(0, 30) + '…' : cam.stream_url} />
                <Row icon={<FiberManualRecord style={{ fontSize: 12 }} />} label="Status"  value={cam.status} />
                <Row icon={<FiberManualRecord style={{ fontSize: 12 }} />} label="Zone"    value={cam.zone_name ?? '—'} />
              </div>
            </section>
          )}

          {/* AI detection results */}
          <DetectionPanel
            frame={lastFrame}
            status={detStatus}
            accidents={lastFrame?.accidents ?? []}
          />

          {!cam && (
            <div className="flex items-center justify-center py-8">
              <p className="text-xs text-gray-400">Camera not found in database</p>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-100 shrink-0">
          {confirmDelete ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-700 text-center">
                Remove this camera permanently?
              </p>
              <p className="text-[10px] text-gray-400 text-center leading-snug">
                The camera and its stream will be deleted. Historical incident records are preserved.
              </p>
              {deleteError && (
                <p className="text-[10px] text-red-500 text-center">{deleteError}</p>
              )}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => { setConfirmDelete(false); setDeleteError(null) }}
                  className="flex-1 text-xs font-medium text-gray-600 bg-gray-100
                    hover:bg-gray-200 rounded-lg px-3 py-2 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="flex-1 text-xs font-semibold text-white bg-red-600
                    hover:bg-red-700 rounded-lg px-3 py-2 transition-colors disabled:opacity-50"
                >
                  {deleting ? 'Removing…' : 'Yes, Remove'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium
                  text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg px-3 py-2 transition-colors"
              >
                <EditOutlined style={{ fontSize: 14 }} />
                Rename
              </button>
              {hasRole('admin') && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center justify-center gap-1.5 text-xs font-medium
                    text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg px-3 py-2
                    transition-colors"
                >
                  <DeleteOutlined style={{ fontSize: 14 }} />
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CameraDetailView
