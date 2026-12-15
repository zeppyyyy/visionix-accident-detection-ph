import { useState } from 'react'
import { DeleteOutlined } from '@mui/icons-material'
import { DirectionsCarOutlined } from '@mui/icons-material'
import { deleteClip, getClipUrl, getSnapshotUrl, type StoredAccident } from '../../../api/accidents'
import { useAuth } from '../../../contexts/AuthContext'
import { STATUS_LABEL, vehicleTitle } from '../../../components/detection/AccidentDisplay'
import { STATUS_DOT, fmtDetected } from '../lib/clipsView'

// A clip that is still missing this long after detection is not "processing" any more.
const CLIP_PROCESSING_WINDOW_MS = 10 * 60_000

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 px-4 py-3">
    <dt className="text-sm text-white/50">{label}</dt>
    <dd className="min-w-0 truncate text-right text-sm text-white">{children}</dd>
  </div>
)

/** Player + details for one clip, styled for the dark Sheet. Clips-only; Alerts keeps its own panel. */
export const ClipPlayer = ({ acc, onDeleted }: { acc: StoredAccident; onDeleted?: (id: number) => void }) => {
  const { hasRole } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [failedClip, setFailedClip] = useState<string | null>(null)
  const hasSnapshot = !!acc.snapshot_path
  const videoErr    = !!acc.clip_path && failedClip === acc.clip_path
  const showVideo   = !!acc.clip_path && !videoErr
  const [openedAt]  = useState(() => Date.now())   // fixed at open time; keeps render pure
  const isRecent    = openedAt - new Date(acc.detected_at).getTime() < CLIP_PROCESSING_WINDOW_MS
  const status      = STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending
  const dot         = STATUS_DOT[acc.status] ?? STATUS_DOT.pending

  const notice = videoErr ? 'Clip unavailable' : isRecent ? 'Clip processing…' : 'No media available'

  return (
    <div>
      {/* Video */}
      <div className="relative aspect-video bg-black">
        {showVideo ? (
          <video
            key={acc.clip_path}
            src={getClipUrl(acc.id, acc.clip_path!)}
            controls
            autoPlay
            playsInline
            onError={() => setFailedClip(acc.clip_path)}
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : (
          <>
            {hasSnapshot && (
              <img
                src={getSnapshotUrl(acc.id, acc.snapshot_path!)}
                alt="Snapshot of the incident"
                className="absolute inset-0 h-full w-full object-contain"
              />
            )}
            <div className={hasSnapshot
              ? 'absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 backdrop-blur-md'
              : 'absolute inset-0 flex items-center justify-center'}
            >
              <span role="status" className={hasSnapshot ? 'text-xs text-white/80' : 'text-sm text-white/40'}>
                {notice}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Details */}
      <div className="space-y-5 px-5 pb-6 pt-5">
        <div>
          <h2 className="text-xl font-semibold capitalize leading-tight text-white">
            {vehicleTitle(acc)}
          </h2>
          <p className="mt-1 text-sm text-white/50">{fmtDetected(acc.detected_at)}</p>
          <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/80">
            <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
            {status.label}
          </p>
        </div>

        <dl className="divide-y divide-white/10 overflow-hidden rounded-2xl bg-white/[0.06]">
          <Row label="Camera">{acc.camera_id}</Row>
          {acc.zone_name && <Row label="Location">{acc.zone_name}</Row>}
          <Row label="Confidence">{Math.round(acc.confidence * 100)}%</Row>
          <Row label="Incident"><span className="font-mono">#{acc.id}</span></Row>
        </dl>

        {acc.vehicles.length > 0 && (
          <section aria-label="Vehicles involved">
            <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-white/40">
              Vehicles involved
            </h3>
            <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl bg-white/[0.06]">
              {acc.vehicles.map((v, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                  <DirectionsCarOutlined style={{ fontSize: 18 }} className="shrink-0 text-white/40" />
                  <span className="min-w-0 flex-1 truncate text-sm capitalize text-white">
                    {[v.color, v.class].filter(Boolean).join(' ')}
                  </span>
                  {v.plate && (
                    <span className="shrink-0 rounded-md bg-[#008080]/20 px-2 py-0.5 font-mono text-xs
                      font-semibold tracking-wide text-teal-300">
                      {v.plate}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasRole('admin') && acc.clip_path && (
          <div className="pt-1">
            <button
              type="button"
              onClick={async () => {
                if (!confirming) { setConfirming(true); return }
                setDeleteError(null)
                try {
                  await deleteClip(acc.id)
                  onDeleted?.(acc.id)
                } catch (err) {
                  setDeleteError(err instanceof Error ? err.message : 'Could not delete this clip.')
                  setConfirming(false)
                }
              }}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold transition active:scale-[0.98] ${
                confirming ? 'bg-red-600 text-white' : 'bg-white/[0.08] text-red-400'}`}
            >
              <DeleteOutlined style={{ fontSize: 18 }} />
              {confirming ? 'Tap again to delete this clip' : 'Delete clip'}
            </button>
            {confirming && (
              <button type="button" onClick={() => setConfirming(false)}
                className="mt-2 w-full text-center text-[14px] text-white/50">Cancel</button>
            )}
            {deleteError && <p role="alert" className="mt-2 text-center text-sm text-red-400">{deleteError}</p>}
          </div>
        )}
      </div>
    </div>
  )
}

export default ClipPlayer
