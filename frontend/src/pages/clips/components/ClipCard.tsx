import { PlayArrow, VideocamOutlined, PlaceOutlined } from '@mui/icons-material'
import { getSnapshotUrl, type StoredAccident } from '../../../api/accidents'
import { STATUS_LABEL, vehicleTitle, timeAgo } from '../../../components/detection/AccidentDisplay'

interface ClipCardProps {
  acc:    StoredAccident
  onPlay: () => void
}

export const ClipCard = ({ acc, onPlay }: ClipCardProps) => {
  const sty = STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending

  return (
    <button
      type="button"
      onClick={onPlay}
      className="group relative aspect-video w-full rounded-xl overflow-hidden bg-[#161616]
        border border-gray-200/20 shadow-[0_1px_3px_rgba(0,0,0,0.12)] text-left"
    >
      {acc.snapshot_path ? (
        <img
          src={getSnapshotUrl(acc.id, acc.snapshot_path)}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-90
            group-hover:opacity-100 transition-opacity"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a1a1a]">
          <VideocamOutlined style={{ fontSize: 28 }} className="text-white/15" />
        </div>
      )}

      {/* status pill */}
      <span className={`absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5
        rounded-full border capitalize bg-white/95 ${sty.cls}`}>
        {sty.label}
      </span>

      {/* play button */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-11 h-11 rounded-full bg-black/55 group-hover:bg-[#008080]
          flex items-center justify-center backdrop-blur-sm transition-colors">
          <PlayArrow style={{ fontSize: 22 }} className="text-white ml-0.5" />
        </div>
      </div>

      {/* footer */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85
        to-transparent px-2.5 py-2">
        <p className="text-white text-xs font-semibold capitalize truncate">
          {vehicleTitle(acc)}
        </p>
        <div className="flex items-center gap-2 text-[10px] text-white/60 mt-0.5">
          <span className="flex items-center gap-0.5 truncate min-w-0">
            <VideocamOutlined style={{ fontSize: 10 }} className="shrink-0" />
            <span className="truncate">{acc.camera_id}</span>
          </span>
          {acc.zone_name && (
            <span className="flex items-center gap-0.5 truncate min-w-0">
              <PlaceOutlined style={{ fontSize: 10 }} className="shrink-0" />
              <span className="truncate">{acc.zone_name}</span>
            </span>
          )}
          <span className="ml-auto shrink-0">{timeAgo(acc.detected_at)}</span>
        </div>
      </div>
    </button>
  )
}

export default ClipCard
