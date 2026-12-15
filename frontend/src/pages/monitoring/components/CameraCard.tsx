import { useState, useEffect } from 'react'
import { FiberManualRecord } from '@mui/icons-material'

interface CameraCardProps {
  name:        string
  delayClass?: string
  onSelect?:   (name: string) => void
  streamUrl?:  string
  label?:      string
  hasAlert?:   boolean
  isOnline?:   boolean
}

export const CameraCard = ({
  name, delayClass = 'anim-delay-0', onSelect, streamUrl, label, hasAlert = false, isOnline = true,
}: CameraCardProps) => {
  const title = label ?? name
  const [loaded,  setLoaded]  = useState(false)
  const [errored, setErrored] = useState(false)

  // `isOnline` reflects the backend's RTSP connection to the camera — this tile's own
  // <img> connection can drop for its own reasons without the camera ever going
  // offline, so retry on a timer whenever the tile is actually stuck on "No Signal,"
  // rather than only when `isOnline` itself flips.
  useEffect(() => {
    if (!errored) return
    const id = setInterval(() => {
      setErrored(false)
      setLoaded(false)
    }, 8000)
    return () => clearInterval(id)
  }, [errored])

  const showStream = isOnline && streamUrl && !errored

  return (
    <div className={`relative aspect-video card-enter ${delayClass} rounded-xl
      ${hasAlert ? 'ring-2 ring-red-500/60' : ''}`}>

      <button
        type="button"
        title={`View ${name}`}
        onClick={() => onSelect?.(name)}
        className="absolute inset-0 w-full h-full rounded-xl overflow-hidden cursor-pointer group
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008080]"
      >
        {/* Dark background always visible beneath the stream */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#1c1c1c] via-[#242424] to-[#1c1c1c]" />

        {/* Live MJPEG stream */}
        {showStream && (
          <img
            src={streamUrl}
            alt={label ?? name}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            onLoadStart={() => setLoaded(true)}
            onLoad={() => setLoaded(true)}
            onError={() => { setLoaded(false); setErrored(true) }}
          />
        )}

        {/* Connecting spinner — shown while stream hasn't delivered first frame */}
        {showStream && !loaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
            <span className="text-[9px] font-medium text-white/30 tracking-wide">Connecting…</span>
          </div>
        )}

        {/* Offline / error state */}
        {!showStream && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10px] font-bold tracking-[0.18em] uppercase text-white/20">
              {!isOnline ? 'Offline' : errored ? 'No Signal' : 'No Preview'}
            </span>
          </div>
        )}

        {/* Top bar: camera name + zone */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between
          px-2.5 pt-2 pb-5 bg-gradient-to-b from-black/65 to-transparent">
          <div className="flex items-center gap-1.5">
            <FiberManualRecord
              className={isOnline ? 'text-red-500 animate-pulse' : 'text-gray-400'}
              style={{ fontSize: 7 }}
            />
            <span className="text-white text-[11px] font-bold leading-none tracking-wide">{title}</span>
            {!isOnline && (
              <span className="text-gray-300 text-[9px] font-semibold uppercase tracking-wide">Offline</span>
            )}
          </div>
        </div>

        {hasAlert && (
          <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500
            shadow-[0_0_0_3px_rgba(239,68,68,0.25)]" />
        )}

        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-white/[0.04]
          transition-opacity duration-100" />

        <div className={`absolute bottom-0 left-0 right-0 h-[2px] ${isOnline ? 'bg-green-400' : 'bg-gray-500'}`} />
      </button>
    </div>
  )
}

export default CameraCard
