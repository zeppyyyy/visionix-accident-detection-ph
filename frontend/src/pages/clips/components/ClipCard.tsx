import { PlayArrow, VideocamOutlined } from '@mui/icons-material'
import { getSnapshotUrl, type StoredAccident } from '../../../api/accidents'
import { STATUS_LABEL, vehicleTitle, timeAgo } from '../../../components/detection/AccidentDisplay'
import { STATUS_DOT } from '../lib/clipsView'

interface ClipCardProps {
  acc:    StoredAccident
  onPlay: () => void
}

export const ClipCard = ({ acc, onPlay }: ClipCardProps) => {
  const label = (STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending).label
  const dot   = STATUS_DOT[acc.status] ?? STATUS_DOT.pending
  const where = [acc.camera_id, acc.zone_name].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`Play clip: ${vehicleTitle(acc)}, ${where}, ${timeAgo(acc.detected_at)}`}
      className="group block w-full text-left rounded-2xl outline-none
        transition-transform duration-200 ease-out active:scale-[0.98]
        motion-reduce:transition-none motion-reduce:active:scale-100
        focus-visible:ring-2 focus-visible:ring-[#008080] focus-visible:ring-offset-2 focus-visible:ring-offset-gray-50"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-gray-200
        shadow-sm ring-1 ring-black/5 transition-shadow duration-200 group-hover:shadow-lg">
        {acc.snapshot_path ? (
          <img
            src={getSnapshotUrl(acc.id, acc.snapshot_path)}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover
              transition-transform duration-300 ease-out group-hover:scale-[1.03]
              motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
            <VideocamOutlined style={{ fontSize: 28 }} className="text-gray-300" />
          </div>
        )}

        {/* Play affordance: on hover / keyboard focus, always visible on touch screens */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/0
          transition-colors duration-200 group-hover:bg-black/15 group-focus-visible:bg-black/15">
          <span className="flex h-11 w-11 items-center justify-center rounded-full
            bg-white/80 text-gray-900 shadow-md backdrop-blur-md
            opacity-0 scale-90 transition-all duration-200
            group-hover:opacity-100 group-hover:scale-100
            group-focus-visible:opacity-100 group-focus-visible:scale-100
            [@media(hover:none)]:opacity-100 [@media(hover:none)]:scale-100">
            <PlayArrow style={{ fontSize: 24 }} className="ml-0.5" />
          </span>
        </div>
      </div>

      {/* Text sits below the picture, never on top of it */}
      <div className="px-1 pt-2.5">
        <p className="truncate text-[13px] font-semibold capitalize text-gray-900">
          {vehicleTitle(acc)}
        </p>
        <p className="mt-0.5 truncate text-xs text-gray-500">{where}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
          <span className="font-medium text-gray-700">{label}</span>
          <span aria-hidden="true">{'·'}</span>
          <span className="truncate">{timeAgo(acc.detected_at)}</span>
        </p>
      </div>
    </button>
  )
}

export default ClipCard
