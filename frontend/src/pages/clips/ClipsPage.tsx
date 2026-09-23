import { useMemo, useState } from 'react'
import { SearchOutlined, OndemandVideoOutlined, RefreshOutlined } from '@mui/icons-material'
import { useClipsData } from './hooks/useClipsData'
import { ClipCard } from './components/ClipCard'
import { ClipViewer, matchesSearch } from '../../components/detection/AccidentDisplay'
import { SectionHeader } from '../../components/ui/SectionHeader'
import type { StoredAccident } from '../../api/accidents'

type StatusFilter = 'all' | StoredAccident['status']

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all',        label: 'All'        },
  { value: 'confirmed',  label: 'Confirmed'  },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'escalated',  label: 'Escalated'  },
  { value: 'pending',    label: 'Pending'    },
]

const dayLabel = (iso: string): string => {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, yesterday)) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

const groupByDay = (clips: StoredAccident[]): { label: string; items: StoredAccident[] }[] => {
  const groups: { label: string; items: StoredAccident[] }[] = []
  for (const clip of clips) {
    const label = dayLabel(clip.detected_at)
    const last = groups[groups.length - 1]
    if (last && last.label === label) {
      last.items.push(clip)
    } else {
      groups.push({ label, items: [clip] })
    }
  }
  return groups
}

export const ClipsPage = () => {
  const { clips, loading, lastUpdated, refresh, loadMore, canLoadMore } = useClipsData()
  const [search,  setSearch]  = useState('')
  const [status,  setStatus]  = useState<StatusFilter>('all')
  const [playing, setPlaying] = useState<StoredAccident | null>(null)

  const filtered = useMemo(() => {
    let data = clips
    if (status !== 'all') data = data.filter((a) => a.status === status)
    if (search) data = data.filter((a) => matchesSearch(a, search))
    return data
  }, [clips, status, search])

  const isFiltered = search !== '' || status !== 'all'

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
          <h1 className="text-base font-semibold text-gray-900">Incident Clips</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Every recorded accident clip — replay anytime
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
            onClick={refresh}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-600
              bg-white border border-gray-200 hover:border-gray-300 rounded-md
              px-3 py-1.5 transition-colors"
          >
            <RefreshOutlined style={{ fontSize: 14 }} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap shrink-0">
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
        <div className="flex items-center bg-white border border-gray-200 rounded-md overflow-hidden shrink-0">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatus(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium border-r border-gray-100 last:border-r-0
                transition-colors ${
                status === opt.value
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid — fills remaining space and scrolls independently */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-gray-200 border-t-gray-500
              rounded-full animate-spin" />
            <p className="text-xs text-gray-400">Loading…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-center">
            <OndemandVideoOutlined style={{ fontSize: 28 }} className="text-gray-200" />
            <p className="text-sm font-medium text-gray-400">
              {isFiltered ? 'No clips match your search' : 'No clips recorded yet'}
            </p>
            {!isFiltered && (
              <p className="text-xs text-gray-400 max-w-xs">
                Clips appear here once the AI pipeline confirms an accident and extracts a clip.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-5">
              {groupByDay(filtered).map((group) => (
                <div key={group.label}>
                  <SectionHeader title={group.label} className="mb-2 sticky top-0 bg-gray-50/95 backdrop-blur-sm py-1.5 z-10" />
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                    {group.items.map((acc, i) => (
                      <div key={acc.id} className={`card-enter anim-delay-${Math.min(i, 5)}`}>
                        <ClipCard acc={acc} onPlay={() => setPlaying(acc)} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {canLoadMore && (
              <div className="flex justify-center py-4">
                <button
                  type="button"
                  onClick={loadMore}
                  className="text-xs font-medium text-gray-600 bg-white border border-gray-200
                    hover:border-gray-300 rounded-md px-4 py-2 transition-colors"
                >
                  Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {playing && <ClipViewer acc={playing} onClose={() => setPlaying(null)} />}
    </div>
  )
}

export default ClipsPage
