import { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ReportOutlined, WarningAmberOutlined, HistoryOutlined,
  HourglassEmptyOutlined, SearchOutlined, RefreshOutlined,
  VideocamOutlined, PlaceOutlined,
  CheckCircleOutlined, CancelOutlined, ArrowUpwardOutlined,
  ChevronRightOutlined, PlayCircleOutlineOutlined,
} from '@mui/icons-material'
import {
  fetchConfirmedAccidents, fetchPendingAccidents, fetchAccidents,
  reviewAccident, getSnapshotUrl, getClipUrl,
  type StoredAccident, type ReviewAction,
} from '../../api/accidents'
import { useConfirmedCount } from '../../contexts/DetectionContext'
import {
  STATUS_LABEL, ClipViewer, VehicleChips,
  vehicleTitle, timeAgo, fmtAbsolute, matchesSearch,
} from '../../components/detection/AccidentDisplay'

const CONFIRMED_POLL_MS = 5_000
const PENDING_POLL_MS   = 8_000
const HISTORY_POLL_MS   = 15_000

// ── Types ─────────────────────────────────────────────────────────────────────

type Tab        = 'alerts' | 'pending' | 'history'
type Priority   = 'critical' | 'high' | 'medium' | 'low'
type SevFilter  = Priority | 'all'
type TimeFilter = '1h' | '6h' | '24h' | 'all'

// ── Priority config ───────────────────────────────────────────────────────────

const toPriority = (confidence: number): Priority => {
  if (confidence >= 0.85) return 'critical'
  if (confidence >= 0.70) return 'high'
  if (confidence >= 0.55) return 'medium'
  return 'low'
}

const PRI = {
  critical: { label: 'Critical', stripe: 'bg-red-500',    dot: 'bg-red-500',    labelColor: 'text-red-700'    },
  high:     { label: 'High',     stripe: 'bg-orange-400', dot: 'bg-orange-400', labelColor: 'text-orange-600' },
  medium:   { label: 'Medium',   stripe: 'bg-amber-400',  dot: 'bg-amber-400',  labelColor: 'text-amber-600'  },
  low:      { label: 'Low',      stripe: 'bg-sky-400',    dot: 'bg-sky-400',    labelColor: 'text-sky-600'    },
} as const

const SEV_DOT: Record<SevFilter, string> = {
  all:      '',
  critical: 'bg-red-400',
  high:     'bg-orange-400',
  medium:   'bg-amber-400',
  low:      'bg-sky-400',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const withinHours = (iso: string, h: number): boolean =>
  Date.now() - new Date(iso).getTime() < h * 3_600_000

// ── Summary bar ───────────────────────────────────────────────────────────────

const SummaryBar = ({
  confirmed,
  pending,
}: {
  confirmed: StoredAccident[]
  pending:   StoredAccident[]
}) => {
  const critical = confirmed.filter((a) => toPriority(a.confidence) === 'critical').length
  const high     = confirmed.filter((a) => toPriority(a.confidence) === 'high').length
  const medium   = confirmed.filter((a) => toPriority(a.confidence) === 'medium').length

  const items = [
    { dot: 'bg-gray-400',   value: confirmed.length, label: 'active alerts' },
    { dot: 'bg-red-500',    value: critical,          label: 'critical'      },
    { dot: 'bg-orange-400', value: high,              label: 'high'          },
    { dot: 'bg-amber-400',  value: medium,            label: 'medium'        },
    { dot: 'bg-amber-500',  value: pending.length,    label: 'pending review'},
  ]

  return (
    <div className="flex items-center flex-wrap gap-0 bg-white border border-gray-200 rounded-md
      overflow-hidden divide-x divide-gray-100">
      {items.map(({ dot, value, label }) => (
        <div key={label} className="flex items-center gap-2 px-4 py-2.5">
          <div className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
          <span className="text-sm font-semibold text-gray-900 tabular-nums">{value}</span>
          <span className="text-xs text-gray-500">{label}</span>
        </div>
      ))}
    </div>
  )
}

// ── Filter bar ────────────────────────────────────────────────────────────────

const SEV_OPTIONS: { value: SevFilter; label: string }[] = [
  { value: 'all',      label: 'All'      },
  { value: 'critical', label: 'Critical' },
  { value: 'high',     label: 'High'     },
  { value: 'medium',   label: 'Medium'   },
  { value: 'low',      label: 'Low'      },
]

const TIME_OPTIONS: { value: TimeFilter; label: string }[] = [
  { value: '1h',  label: 'Last 1 h'  },
  { value: '6h',  label: 'Last 6 h'  },
  { value: '24h', label: 'Last 24 h' },
  { value: 'all', label: 'All time'  },
]

const FilterBar = ({
  search, setSearch,
  severity, setSeverity,
  time, setTime,
  tab,
}: {
  search: string;       setSearch:   (v: string)     => void
  severity: SevFilter;  setSeverity: (v: SevFilter)  => void
  time: TimeFilter;     setTime:     (v: TimeFilter) => void
  tab: Tab
}) => (
  <div className="flex items-center gap-2 flex-wrap">
    {/* Search */}
    <div className="relative flex-1 min-w-48">
      <SearchOutlined
        style={{ fontSize: 14 }}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
      />
      <input
        type="search"
        placeholder="Search camera, zone, vehicle, plate…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-md
          text-gray-900 placeholder:text-gray-400 focus:outline-none
          focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-colors"
      />
    </div>

    {/* Severity filter — alerts tab only */}
    {tab === 'alerts' && (
      <div className="flex items-center bg-white border border-gray-200 rounded-md overflow-hidden shrink-0">
        {SEV_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setSeverity(opt.value)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium
              border-r border-gray-100 last:border-r-0 transition-colors ${
              severity === opt.value
                ? 'bg-gray-900 text-white'
                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
            }`}
          >
            {opt.value !== 'all' && (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  severity === opt.value ? 'bg-white/60' : SEV_DOT[opt.value]
                }`}
              />
            )}
            {opt.label}
          </button>
        ))}
      </div>
    )}

    {/* Time filter */}
    <div className="flex items-center bg-white border border-gray-200 rounded-md overflow-hidden shrink-0">
      {TIME_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => setTime(opt.value)}
          className={`px-3 py-1.5 text-xs font-medium border-r border-gray-100
            last:border-r-0 transition-colors ${
            time === opt.value
              ? 'bg-gray-900 text-white'
              : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>
)

// ── Expanded detail panel (shared) ───────────────────────────────────────────

const ExpandedPanel = ({
  acc, imgErr, setImgErr, actions,
}: {
  acc:       StoredAccident
  imgErr:    boolean
  setImgErr: (v: boolean) => void
  actions?:  React.ReactNode
}) => {
  const [videoErr, setVideoErr] = useState(false)

  return (
    <div className="bg-gray-50 border-t border-gray-100 ml-0.5">
      {/* Video clip */}
      {acc.clip_path ? (
        <div className="px-4 pt-3">
          {videoErr ? (
            <div className="w-full rounded border border-dashed border-gray-200 bg-gray-100
              flex items-center justify-center py-5">
              <span className="text-xs text-gray-400">Clip unavailable</span>
            </div>
          ) : (
            <video
              key={acc.clip_path}
              src={getClipUrl(acc.id, acc.clip_path)}
              controls
              preload="metadata"
              className="w-full max-h-64 rounded border border-gray-200 bg-black"
              onError={() => setVideoErr(true)}
            />
          )}
        </div>
      ) : (
        <div className="px-4 pt-3">
          <div className="w-full rounded border border-dashed border-gray-200 bg-gray-50
            flex items-center justify-center gap-2 py-4">
            <div className="w-3 h-3 border border-gray-300 border-t-gray-500 rounded-full animate-spin" />
            <span className="text-xs text-gray-400">Clip processing…</span>
          </div>
        </div>
      )}

      {/* Snapshot + details */}
      <div className="flex gap-4 px-4 py-3">
        <div className="shrink-0 w-28 h-[4.5rem] bg-gray-200 rounded overflow-hidden">
          {acc.snapshot_path && !imgErr ? (
            <img
              src={getSnapshotUrl(acc.id, acc.snapshot_path)}
              alt="Incident snapshot"
              className="w-full h-full object-cover"
              onError={() => setImgErr(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <VideocamOutlined style={{ fontSize: 20 }} className="text-gray-300" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <VehicleChips vehicles={acc.vehicles} />
          <p className="text-[11px] text-gray-400 font-mono">
            {fmtAbsolute(acc.detected_at)}
            <span className="mx-2 text-gray-300">·</span>
            Confidence {Math.round(acc.confidence * 100)}%
            <span className="mx-2 text-gray-300">·</span>
            #{acc.id}
          </p>
          {actions && <div className="flex items-center gap-2 pt-0.5">{actions}</div>}
        </div>
      </div>
    </div>
  )
}

// ── Alert row (confirmed) ─────────────────────────────────────────────────────

const AlertRow = ({
  acc,
  onReviewed,
}: {
  acc:          StoredAccident
  onReviewed?:  (id: number) => void
}) => {
  const [open,   setOpen]   = useState(false)
  const [imgErr, setImgErr] = useState(false)
  const [busy,   setBusy]   = useState(false)
  const priority = toPriority(acc.confidence)
  const cfg      = PRI[priority]

  const handleFalsePositive = async () => {
    setBusy(true)
    try {
      await reviewAccident(acc.id, 'reject')
      onReviewed?.(acc.id)
    } catch { /* keep on error */ }
    finally { setBusy(false) }
  }

  return (
    <div className="border-b border-gray-100 last:border-b-0 group">
      <div className="flex items-stretch group-hover:bg-gray-50 transition-colors">
        {/* Priority stripe */}
        <div className={`w-0.5 shrink-0 ${cfg.stripe}`} />

        {/* Main content — click to expand */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex-1 flex items-center gap-4 px-4 py-3 min-w-0 text-left
            focus:outline-none focus-visible:ring-1 focus-visible:ring-inset
            focus-visible:ring-gray-300"
        >
          {/* Priority label */}
          <div className="flex items-center gap-1.5 shrink-0 w-20">
            <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.labelColor}`}>
              {cfg.label}
            </span>
          </div>

          {/* Title + location */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate capitalize">
              {vehicleTitle(acc)}
            </p>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-[11px] text-gray-500 flex items-center gap-1 shrink-0">
                <VideocamOutlined style={{ fontSize: 11 }} />
                {acc.camera_id}
              </span>
              {acc.zone_name && (
                <span className="text-[11px] text-gray-400 flex items-center gap-1 truncate">
                  <PlaceOutlined style={{ fontSize: 11 }} />
                  {acc.zone_name}
                </span>
              )}
            </div>
          </div>

          {/* Confidence */}
          <div className="hidden sm:flex flex-col items-end shrink-0 w-12">
            <span className="text-xs font-mono font-medium text-gray-700">
              {Math.round(acc.confidence * 100)}%
            </span>
            <span className="text-[10px] text-gray-400">conf.</span>
          </div>

          {/* Time */}
          <div className="hidden md:flex flex-col items-end shrink-0 w-20 text-right">
            <span className="text-xs text-gray-600">{timeAgo(acc.detected_at)}</span>
            <span className="text-[10px] text-gray-400 font-mono">
              {new Date(acc.detected_at).toLocaleTimeString(undefined, { timeStyle: 'short' })}
            </span>
          </div>
        </button>

        {/* Right side — clip badge + expand chevron */}
        <div className="flex items-center gap-2 pr-3 shrink-0">
          {acc.clip_path && (
            <span className="hidden sm:flex items-center gap-1 text-[10px] text-gray-400
              bg-gray-100 px-1.5 py-0.5 rounded">
              <PlayCircleOutlineOutlined style={{ fontSize: 11 }} />
              clip
            </span>
          )}
          <ChevronRightOutlined
            style={{ fontSize: 16 }}
            className={`text-gray-300 transition-transform duration-150 ${open ? 'rotate-90' : ''}`}
          />
        </div>
      </div>

      {open && (
        <ExpandedPanel
          acc={acc}
          imgErr={imgErr}
          setImgErr={setImgErr}
          actions={
            <button
              type="button"
              disabled={busy}
              onClick={handleFalsePositive}
              className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500
                bg-white border border-gray-200 hover:border-gray-300 hover:text-gray-700
                rounded px-2.5 py-1.5 transition-colors disabled:opacity-40"
            >
              <CancelOutlined style={{ fontSize: 12 }} />
              Mark as False Positive
            </button>
          }
        />
      )}
    </div>
  )
}

// ── Pending row ───────────────────────────────────────────────────────────────

const PendingRow = ({
  acc,
  onReviewed,
}: {
  acc:        StoredAccident
  onReviewed: (id: number, action: ReviewAction) => void
}) => {
  const [busy,   setBusy]   = useState(false)
  const [open,   setOpen]   = useState(false)
  const [imgErr, setImgErr] = useState(false)
  const pct       = Math.round(acc.confidence * 100)
  const threshold = Math.round(acc.confirmed_threshold * 100)

  const act = async (action: ReviewAction, e: React.MouseEvent) => {
    e.stopPropagation()
    setBusy(true)
    try {
      await reviewAccident(acc.id, action)
      onReviewed(acc.id, action)
    } catch { /* keep on error */ }
    finally { setBusy(false) }
  }

  return (
    <div className="border-b border-gray-100 last:border-b-0">
      <div className="flex items-stretch">
        {/* Amber stripe */}
        <div className="w-0.5 shrink-0 bg-amber-400" />

        <div className="flex-1 flex items-center gap-3 px-4 py-3 min-w-0">
          {/* Status label */}
          <div className="flex items-center gap-1.5 shrink-0 w-20">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
              Review
            </span>
          </div>

          {/* Title + meta — clickable for expand */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex-1 min-w-0 text-left focus:outline-none"
          >
            <p className="text-sm font-medium text-gray-900 truncate capitalize">
              {vehicleTitle(acc)}
            </p>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-[11px] text-gray-500 flex items-center gap-1 shrink-0">
                <VideocamOutlined style={{ fontSize: 11 }} />
                {acc.camera_id}
              </span>
              {acc.zone_name && (
                <span className="text-[11px] text-gray-400 flex items-center gap-1 truncate">
                  <PlaceOutlined style={{ fontSize: 11 }} />
                  {acc.zone_name}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <div className="w-24 h-1 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[10px] text-gray-400 font-mono shrink-0">
                {pct}% / {threshold}% to confirm
              </span>
            </div>
          </button>

          {/* Time */}
          <div className="hidden md:block shrink-0 text-right w-20">
            <span className="text-xs text-gray-600">{timeAgo(acc.detected_at)}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={(e) => act('confirm', e)}
              className="flex items-center gap-1 text-[11px] font-semibold text-white
                bg-red-600 hover:bg-red-700 rounded px-2.5 py-1.5 transition-colors
                disabled:opacity-40"
            >
              <CheckCircleOutlined style={{ fontSize: 12 }} />
              Confirm
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={(e) => act('escalate', e)}
              className="flex items-center gap-1 text-[11px] font-semibold text-white
                bg-orange-500 hover:bg-orange-600 rounded px-2.5 py-1.5 transition-colors
                disabled:opacity-40"
            >
              <ArrowUpwardOutlined style={{ fontSize: 12 }} />
              Escalate
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={(e) => act('reject', e)}
              className="flex items-center gap-1 text-[11px] font-medium text-gray-600
                bg-gray-100 hover:bg-gray-200 rounded px-2.5 py-1.5 transition-colors
                disabled:opacity-40"
            >
              <CancelOutlined style={{ fontSize: 12 }} />
              Reject
            </button>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="flex items-center justify-center w-7 h-7 rounded
                text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-colors"
              aria-label="Toggle details"
            >
              <ChevronRightOutlined
                style={{ fontSize: 16 }}
                className={`transition-transform duration-150 ${open ? 'rotate-90' : ''}`}
              />
            </button>
          </div>
        </div>
      </div>

      {open && (
        <ExpandedPanel acc={acc} imgErr={imgErr} setImgErr={setImgErr} />
      )}
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────

const EmptyState = ({ filtered, tab }: { filtered: boolean; tab: Tab }) => (
  <div className="flex flex-col items-center gap-2 py-16 text-center">
    {tab === 'alerts'
      ? <ReportOutlined style={{ fontSize: 28 }} className="text-gray-200" />
      : <HourglassEmptyOutlined style={{ fontSize: 28 }} className="text-gray-200" />
    }
    <p className="text-sm font-medium text-gray-400">
      {filtered
        ? 'No results match your filters'
        : tab === 'alerts' ? 'No active alerts' : 'No pending reviews'
      }
    </p>
    <p className="text-xs text-gray-300">
      {filtered
        ? 'Try adjusting the search or filter criteria.'
        : tab === 'alerts'
        ? 'Confirmed accidents will appear here automatically.'
        : 'Medium-confidence detections will appear here for review.'
      }
    </p>
  </div>
)

// ── History row ───────────────────────────────────────────────────────────────

const HistoryRow = ({ acc }: { acc: StoredAccident }) => {
  const [viewer, setViewer] = useState(false)
  const [imgErr, setImgErr] = useState(false)
  const sty = STATUS_LABEL[acc.status] ?? STATUS_LABEL.pending

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 last:border-b-0
        hover:bg-gray-50 transition-colors">

        {/* Status stripe */}
        <div className={`w-0.5 self-stretch rounded-full shrink-0 ${
          acc.status === 'confirmed' || acc.status === 'dispatched' ? 'bg-green-400' :
          acc.status === 'escalated' ? 'bg-orange-400' :
          acc.status === 'pending'   ? 'bg-amber-400' :
          acc.status === 'rejected'  ? 'bg-red-400' : 'bg-gray-300'
        }`} />

        {/* Snapshot thumbnail */}
        <div className="shrink-0 w-16 h-10 rounded overflow-hidden bg-gray-200">
          {acc.snapshot_path && !imgErr ? (
            <img
              src={getSnapshotUrl(acc.id, acc.snapshot_path)}
              alt="Snapshot"
              className="w-full h-full object-cover"
              onError={() => setImgErr(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <VideocamOutlined style={{ fontSize: 14 }} className="text-gray-300" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border capitalize ${sty.cls}`}>
              {sty.label}
            </span>
            <span className="text-xs font-medium text-gray-800 capitalize truncate">
              {vehicleTitle(acc)}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-gray-400">
            <span className="flex items-center gap-0.5">
              <VideocamOutlined style={{ fontSize: 10 }} />{acc.camera_id}
            </span>
            {acc.zone_name && (
              <span className="flex items-center gap-0.5">
                <PlaceOutlined style={{ fontSize: 10 }} />{acc.zone_name}
              </span>
            )}
            <span>{timeAgo(acc.detected_at)}</span>
            <span className="font-mono">{Math.round(acc.confidence * 100)}%</span>
          </div>
        </div>

        {/* Clip indicator + play */}
        {acc.clip_path ? (
          <button
            type="button"
            onClick={() => setViewer(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-white
              bg-[#008080] hover:bg-teal-700 rounded-lg px-3 py-1.5 transition-colors shrink-0"
          >
            <PlayCircleOutlineOutlined style={{ fontSize: 14 }} />
            Play Clip
          </button>
        ) : acc.snapshot_path ? (
          <button
            type="button"
            onClick={() => setViewer(true)}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-500
              bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5 transition-colors shrink-0"
          >
            <VideocamOutlined style={{ fontSize: 14 }} />
            Snapshot
          </button>
        ) : (
          <span className="text-[10px] text-gray-300 shrink-0">No media</span>
        )}
      </div>

      {viewer && <ClipViewer acc={acc} onClose={() => setViewer(false)} />}
    </>
  )
}

// ── List header ───────────────────────────────────────────────────────────────

const ListHeader = ({ left, right }: { left: string; right: string }) => (
  <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-100">
    <p className="text-[11px] text-gray-500">{left}</p>
    <p className="text-[11px] text-gray-400">{right}</p>
  </div>
)

// ── Page ──────────────────────────────────────────────────────────────────────

export const AlertsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab,  setTab]  = useState<Tab>((searchParams.get('tab') as Tab) ?? 'alerts')

  const [confirmed,   setConfirmed]   = useState<StoredAccident[]>([])
  const [pending,     setPending]     = useState<StoredAccident[]>([])
  const [history,     setHistory]     = useState<StoredAccident[]>([])
  const [loadingC,    setLoadingC]    = useState(true)
  const [loadingP,    setLoadingP]    = useState(true)
  const [loadingH,    setLoadingH]    = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const [search,   setSearch]   = useState('')
  const [severity, setSeverity] = useState<SevFilter>('all')
  const [time,     setTime]     = useState<TimeFilter>('24h')

  const { clear: clearConfirmed } = useConfirmedCount()

  const loadConfirmed = useCallback(async () => {
    try {
      const data = await fetchConfirmedAccidents(100)
      setConfirmed(Array.isArray(data) ? data : [])
      setLastUpdated(new Date())
    } catch { /* keep old */ }
    finally { setLoadingC(false) }
  }, [])

  const loadPending = useCallback(async () => {
    try {
      const data = await fetchPendingAccidents(100)
      setPending(Array.isArray(data) ? data : [])
      setLastUpdated(new Date())
    } catch { /* keep old */ }
    finally { setLoadingP(false) }
  }, [])

  const loadHistory = useCallback(async () => {
    try {
      const data = await fetchAccidents({ limit: 200 })
      setHistory(Array.isArray(data) ? data : [])
      setLastUpdated(new Date())
    } catch { /* keep old */ }
    finally { setLoadingH(false) }
  }, [])

  useEffect(() => {
    clearConfirmed()
    loadConfirmed()
    const id = setInterval(loadConfirmed, CONFIRMED_POLL_MS)
    return () => clearInterval(id)
  }, [loadConfirmed, clearConfirmed])

  useEffect(() => {
    loadPending()
    const id = setInterval(loadPending, PENDING_POLL_MS)
    return () => clearInterval(id)
  }, [loadPending])

  useEffect(() => {
    loadHistory()
    const id = setInterval(loadHistory, HISTORY_POLL_MS)
    return () => clearInterval(id)
  }, [loadHistory])

  const handleTabChange = (t: Tab) => {
    setTab(t)
    setSearch('')
    setSeverity('all')
    setSearchParams(t === 'alerts' ? {} : { tab: t }, { replace: true })
  }

  const handleReviewed = useCallback((id: number, _action: ReviewAction) => {
    setPending((prev) => prev.filter((a) => a.id !== id))
  }, [])

  const handleConfirmedReviewed = useCallback((id: number) => {
    setConfirmed((prev) => prev.filter((a) => a.id !== id))
  }, [])

  const filteredConfirmed = useMemo(() => {
    let data = confirmed
    if (severity !== 'all') data = data.filter((a) => toPriority(a.confidence) === severity)
    if (time !== 'all') {
      const hours = time === '1h' ? 1 : time === '6h' ? 6 : 24
      data = data.filter((a) => withinHours(a.detected_at, hours))
    }
    if (search) data = data.filter((a) => matchesSearch(a, search))
    return data
  }, [confirmed, severity, time, search])

  const filteredPending = useMemo(() => {
    if (!search) return pending
    return pending.filter((a) => matchesSearch(a, search))
  }, [pending, search])

  const filteredHistory = useMemo(() => {
    if (!search) return history
    return history.filter((a) => matchesSearch(a, search))
  }, [history, search])

  const isFiltered        = search !== '' || severity !== 'all' || time !== '24h'
  const isPendingFiltered = search !== ''
  const isHistoryFiltered = search !== ''
  const loading           = tab === 'alerts' ? loadingC : tab === 'pending' ? loadingP : loadingH
  const count             = tab === 'alerts' ? filteredConfirmed.length
                          : tab === 'pending' ? filteredPending.length
                          : filteredHistory.length

  return (
    <div className="
      fixed top-16 left-0 right-0 bottom-14
      lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem]
      flex flex-col gap-3 px-4 pt-3 pb-3
      lg:px-0 lg:pt-0 lg:pb-0
    ">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Alerts &amp; Review</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Live accident alerts and pending verification queue
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {lastUpdated && (
            <span className="hidden sm:block text-[10px] text-gray-400 font-mono">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={() => tab === 'alerts' ? loadConfirmed() : tab === 'pending' ? loadPending() : loadHistory()}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-600
              bg-white border border-gray-200 hover:border-gray-300 rounded-md
              px-3 py-1.5 transition-colors"
          >
            <RefreshOutlined style={{ fontSize: 14 }} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="shrink-0">
        <SummaryBar confirmed={confirmed} pending={pending} />
      </div>

      {/* Tabs */}
      <div className="flex items-end border-b border-gray-200 gap-0 shrink-0">
        {([
          { t: 'alerts'  as Tab, label: 'Live Alerts',    count: confirmed.length, color: 'bg-red-100 text-red-700',    icon: null },
          { t: 'pending' as Tab, label: 'Pending Review', count: pending.length,   color: 'bg-amber-100 text-amber-700', icon: null },
          { t: 'history' as Tab, label: 'All Accidents',  count: history.length,   color: 'bg-gray-100 text-gray-600',  icon: <HistoryOutlined style={{ fontSize: 14 }} /> },
        ] as const).map(({ t, label, count: c, color, icon }) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTabChange(t)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium
              border-b-2 -mb-px transition-colors ${
              tab === t
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {icon}{label}
            {c > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${color}`}>
                {c}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="shrink-0">
        <FilterBar
          search={search}     setSearch={setSearch}
          severity={severity} setSeverity={setSeverity}
          time={time}         setTime={setTime}
          tab={tab}
        />
      </div>

      {/* List — fills remaining space and scrolls independently */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-gray-200 border-t-gray-500
            rounded-full animate-spin" />
          <p className="text-xs text-gray-400">Loading…</p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-lg
          overflow-y-auto">
          {tab === 'alerts' ? (
            filteredConfirmed.length === 0 ? (
              <EmptyState filtered={isFiltered} tab="alerts" />
            ) : (
              <>
                <ListHeader
                  left={`Confirmed events · confidence ≥ ${confirmed[0] ? Math.round(confirmed[0].confirmed_threshold * 100) : 0}%`}
                  right={`${count} result${count !== 1 ? 's' : ''}`}
                />
                {filteredConfirmed.map((a) => (
                  <AlertRow key={a.id} acc={a} onReviewed={handleConfirmedReviewed} />
                ))}
              </>
            )
          ) : tab === 'pending' ? (
            filteredPending.length === 0 ? (
              <EmptyState filtered={isPendingFiltered} tab="pending" />
            ) : (
              <>
                <ListHeader
                  left="Awaiting verification · sorted newest first"
                  right={`${count} item${count !== 1 ? 's' : ''}`}
                />
                {filteredPending.map((a) => (
                  <PendingRow key={a.id} acc={a} onReviewed={handleReviewed} />
                ))}
              </>
            )
          ) : (
            filteredHistory.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <HistoryOutlined style={{ fontSize: 28 }} className="text-gray-200" />
                <p className="text-sm font-medium text-gray-400">
                  {isHistoryFiltered ? 'No results match your search' : 'No accident records yet'}
                </p>
              </div>
            ) : (
              <>
                <ListHeader
                  left={`All accident events · newest first · click Play Clip to watch`}
                  right={`${count} record${count !== 1 ? 's' : ''}`}
                />
                {filteredHistory.map((a) => (
                  <HistoryRow key={a.id} acc={a} />
                ))}
              </>
            )
          )}
        </div>
      )}

    </div>
  )
}

export default AlertsPage
