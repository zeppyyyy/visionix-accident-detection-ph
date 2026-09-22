import { AccessTimeOutlined, HourglassEmptyOutlined } from '@mui/icons-material'
import type { StoredAccident } from '../../../api/accidents'

const fmtAgo = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  return mins < 60 ? `${mins}m ago` : `${Math.floor(mins / 60)}h ago`
}

const vehicleDesc = (acc: StoredAccident) =>
  acc.vehicle_types.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' vs ') ||
  'Possible accident'

export const PendingVerification = ({
  accidents,
  onReview,
}: {
  accidents: StoredAccident[]
  onReview?: () => void
}) => (
  <div className="flex flex-col gap-2.5">
    <div className="flex items-baseline gap-1.5">
      <span className="text-2xl font-bold text-gray-900 leading-none">{accidents.length}</span>
      <span className="text-xs text-gray-400">awaiting review</span>
    </div>

    {accidents.length === 0 ? (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <HourglassEmptyOutlined style={{ fontSize: 28 }} className="text-gray-200" />
        <p className="text-xs text-gray-400">No pending reviews</p>
        <p className="text-[11px] text-gray-300">
          Medium-confidence detections will appear here for review.
        </p>
      </div>
    ) : (
      <div className="space-y-1.5 overflow-y-auto scrollbar-thin-minimal">
        {accidents.slice(0, 4).map((a) => (
          <div
            key={a.id}
            className="flex items-center gap-2.5 border border-amber-100 bg-amber-50/60
              rounded-lg px-3 py-2"
          >
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-800 truncate capitalize">
                {vehicleDesc(a)}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                <AccessTimeOutlined style={{ fontSize: 10 }} className="text-gray-400 shrink-0" />
                <p className="text-[10px] text-gray-400">
                  {a.camera_id} · {fmtAgo(a.detected_at)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onReview}
              className="text-[10px] font-semibold text-amber-700 hover:text-amber-900
                bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg transition-colors
                shrink-0"
            >
              Review
            </button>
          </div>
        ))}
        {accidents.length > 4 && (
          <p className="text-[10px] text-gray-400 text-center pt-1">
            +{accidents.length - 4} more
          </p>
        )}
      </div>
    )}
  </div>
)

export default PendingVerification
