import { useState } from 'react'
import { FiberManualRecord, OpenInFull, ReportProblemOutlined } from '@mui/icons-material'
import { useDevices } from '../../../contexts/DeviceContext'
import { CameraFeed } from '../../../components/CameraFeed'
import { getCameraStreamUrl, TILE_PREVIEW_WIDTH } from '../../../api/devices'
import type { ApiCamera } from '../../../types/device'

const streamUrl = (cam: ApiCamera) => getCameraStreamUrl(cam.id, TILE_PREVIEW_WIDTH)

interface CCTVCardProps {
  className?: string
}

const MiniThumb = ({
  cam,
  active,
  onClick,
}: {
  cam: ApiCamera
  active: boolean
  onClick: () => void
}) => (
  <button
    type="button"
    title={cam.display_name || cam.id}
    onClick={onClick}
    className={`relative aspect-video bg-[#1c1c1c] hover:bg-[#252525] transition-colors group overflow-hidden
      ${active ? 'ring-1 ring-inset ring-[#008080]/70' : ''}`}
  >
    {cam.status !== 'offline' ? (
      <CameraFeed
        streamUrl={streamUrl(cam)}
        alt={cam.display_name}
        className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
      />
    ) : (
      <div className="absolute inset-0 flex items-center justify-center bg-[#1c1c1c]">
        <span className="text-white/20 text-[8px] font-bold tracking-widest uppercase">Offline</span>
      </div>
    )}
    <div className="absolute bottom-0 left-0 right-0 px-1.5 py-1 bg-black/70">
      <div className="flex items-center gap-1">
        <span className={`w-1 h-1 rounded-full shrink-0 ${cam.status !== 'offline' ? 'bg-emerald-400' : 'bg-gray-500'}`} />
        <span className="text-white/50 text-[8px] font-mono truncate">
          {cam.display_name || cam.id}
        </span>
      </div>
    </div>
  </button>
)

const EmptyThumb = () => (
  <div className="relative aspect-video bg-[#161616]">
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="grid grid-cols-2 gap-px opacity-10">
        {[0, 1, 2, 3].map((i) => <div key={i} className="w-1 h-1 bg-white rounded-[1px]" />)}
      </div>
    </div>
  </div>
)

export const CCTVCard = ({ className = '' }: CCTVCardProps) => {
  const { cameras } = useDevices()
  const [activeIdx, setActiveIdx] = useState(0)

  const safeIdx   = Math.min(activeIdx, Math.max(cameras.length - 1, 0))
  const active    = cameras[safeIdx] ?? null
  const stripCams = cameras.slice(0, 4)
  const padCount  = Math.max(0, 4 - stripCams.length)

  return (
    <div className={`bg-[#111] rounded-xl overflow-hidden border border-gray-200/20
      shadow-[0_1px_3px_rgba(0,0,0,0.12)] flex flex-col min-h-0 ${className}`}>

      {/* ── Primary feed ── */}
      <div className="flex-1 relative min-h-0">
        <div className="absolute inset-0 bg-[#1a1a1a]" />

        {/* Live stream — MJPEG proxy handles both HTTP and RTSP */}
        {active && active.status !== 'offline' && (
          <CameraFeed
            streamUrl={streamUrl(active)}
            alt={active.display_name || active.id}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* No cameras added yet */}
        {!active && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10
                flex items-center justify-center mx-auto mb-2">
                <div className="grid grid-cols-2 gap-0.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="w-1.5 h-1.5 bg-white/20 rounded-[1px]" />
                  ))}
                </div>
              </div>
              <p className="text-white/20 text-[10px] font-mono tracking-widest">NO SIGNAL</p>
              <p className="text-white/10 text-[9px] mt-1">Add a device to preview</p>
            </div>
          </div>
        )}

        {/* Camera exists but is offline */}
        {active && active.status === 'offline' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-white/20 text-[10px] font-mono tracking-widest">CAMERA OFFLINE</p>
          </div>
        )}

        {/* Top bar */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {active && (
              <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-sm rounded-full px-2.5 py-1">
                <FiberManualRecord
                  className={active.status === 'offline' ? 'text-gray-400' : 'text-red-500 animate-pulse'}
                  style={{ fontSize: 7 }}
                />
                <span className="text-white text-[10px] font-semibold tracking-wide">
                  {active.status === 'offline' ? 'OFFLINE' : 'LIVE'}
                </span>
              </div>
            )}
            {active && (
              <div className="flex items-center gap-1.5 bg-red-500/90 backdrop-blur-sm rounded-full px-2.5 py-1">
                <ReportProblemOutlined style={{ fontSize: 10 }} className="text-white" />
                <span className="text-white text-[10px] font-semibold">ALERT</span>
              </div>
            )}
          </div>
          <button
            type="button"
            title="Expand"
            className="w-7 h-7 bg-black/60 backdrop-blur-sm rounded-lg flex items-center
              justify-center text-white/60 hover:text-white transition-colors"
          >
            <OpenInFull style={{ fontSize: 13 }} />
          </button>
        </div>

        {/* Bottom info strip */}
        {active && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80
            to-transparent px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-xs font-semibold">
                  {active.display_name || active.id}
                </p>
                <p className="text-white/30 text-[10px] font-mono">{active.zone_name}</p>
              </div>
              <span className="text-white/30 text-[10px] font-mono">
                {active.protocol.toUpperCase()}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Mini camera strip ── */}
      <div className="grid grid-cols-4 gap-px bg-black/40 border-t border-white/5 shrink-0">
        {stripCams.map((cam, i) => (
          <MiniThumb
            key={cam.id}
            cam={cam}
            active={safeIdx === i}
            onClick={() => setActiveIdx(i)}
          />
        ))}
        {Array.from({ length: padCount }).map((_, i) => (
          <EmptyThumb key={`empty-${i}`} />
        ))}
      </div>

    </div>
  )
}

export default CCTVCard
