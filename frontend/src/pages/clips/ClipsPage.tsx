import { useMemo, useState } from 'react'
import {
  SearchOutlined, CloseRounded, OndemandVideoOutlined, RefreshOutlined,
} from '@mui/icons-material'
import { useClipsData, type ClipOrder } from './hooks/useClipsData'
import { ClipCard } from './components/ClipCard'
import { ClipCardSkeleton } from './components/ClipCardSkeleton'
import { ClipPlayer } from './components/ClipPlayer'
import { ClipsFilterBar } from './components/ClipsFilterBar'
import { clipCountLabel, groupByDay } from './lib/clipsView'
import {
  defaultPeriod, isDefaultPeriod, periodSummary, resolvePeriod,
  type DateRange, type PeriodState,
} from './lib/period'
import { matchesSearch } from '../../components/detection/AccidentDisplay'
import { Sheet } from '../../components/ui/Sheet'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import type { StoredAccident } from '../../api/accidents'

type StatusFilter = 'all' | StoredAccident['status']

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all',        label: 'All'        },
  { value: 'confirmed',  label: 'Confirmed'  },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'escalated',  label: 'Escalated'  },
  { value: 'pending',    label: 'Pending'    },
]

const GRID = 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6'

export const ClipsPage = () => {
  // The range is resolved when the user picks a period (not on every render), so "Today" is stable.
  const [period, setPeriod] = useState<PeriodState>(() => defaultPeriod(new Date()))
  const [range,  setRange]  = useState<DateRange>({})
  const [order,  setOrder]  = useState<ClipOrder>('newest')
  const { clips, loading, lastUpdated, refresh, loadMore, canLoadMore } = useClipsData({ range, order })
  const [search,     setSearch]     = useState('')
  const [status,     setStatus]     = useState<StatusFilter>('all')
  const [playing,    setPlaying]    = useState<StoredAccident | null>(null)
  const [removedIds, setRemovedIds] = useState<Set<number>>(new Set())
  const [refreshing, setRefreshing] = useState(false)

  const filtered = useMemo(() => {
    let data = clips.filter((a) => !removedIds.has(a.id))
    if (status !== 'all') data = data.filter((a) => a.status === status)
    if (search) data = data.filter((a) => matchesSearch(a, search))
    return data
  }, [clips, status, search, removedIds])

  const groups     = useMemo(() => groupByDay(filtered), [filtered])
  const isFiltered = search !== '' || status !== 'all' || !isDefaultPeriod(period)
  const summary    = periodSummary(period, new Date())

  const changePeriod = (p: PeriodState) => {
    setPeriod(p)
    setRange(resolvePeriod(p, new Date()))
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try { await refresh() } finally { setRefreshing(false) }
  }

  const clearFilters = () => { setSearch(''); setStatus('all'); changePeriod(defaultPeriod(new Date())) }

  return (
    <div className="
      fixed top-[calc(4rem_+_env(safe-area-inset-top))] left-0 right-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))]
      lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem]
      flex flex-col gap-4 px-4 pt-3 pb-3
      lg:px-0 lg:pt-0 lg:pb-0
    ">

      {/* Header — large title, quiet metadata */}
      <div className="flex items-end justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-gray-900">Clips</h1>
          <p className="mt-0.5 text-sm text-gray-500" aria-live="polite">
            {loading ? 'Loading…' : clipCountLabel(filtered.length)}
            {summary && !loading && ` · ${summary}`}
            {lastUpdated && !loading && (
              <span className="hidden sm:inline">
                {' · Updated '}
                {lastUpdated.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Refresh clips"
          title="Refresh"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-600
            shadow-sm ring-1 ring-black/5 transition hover:text-gray-900 hover:shadow active:scale-95
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008080]
            disabled:opacity-60 motion-reduce:transition-none"
        >
          <RefreshOutlined
            style={{ fontSize: 18 }}
            className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''}
          />
        </button>
      </div>

      {/* Search + filter */}
      <div className="flex items-center gap-3 flex-wrap shrink-0">
        <div className="relative flex-1 min-w-52">
          <SearchOutlined
            style={{ fontSize: 18 }}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
          />
          <input
            type="text"
            inputMode="search"
            aria-label="Search clips"
            placeholder="Search camera, zone, vehicle, plate"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl bg-gray-200/60 pl-10 pr-9 text-sm text-gray-900
              placeholder:text-gray-400 transition focus:bg-white focus:outline-none
              focus:ring-2 focus:ring-[#008080]/50"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center
                rounded-full bg-gray-400/70 text-white hover:bg-gray-500"
            >
              <CloseRounded style={{ fontSize: 13 }} />
            </button>
          )}
        </div>
        <SegmentedControl
          options={STATUS_OPTIONS}
          value={status}
          onChange={setStatus}
          className="shrink-0"
          ariaLabel="Filter by status"
        />
      </div>

      <ClipsFilterBar
        period={period}
        onPeriodChange={changePeriod}
        order={order}
        onOrderChange={setOrder}
      />

      {/* Content — fills the remaining space and scrolls on its own */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-2">
        {loading ? (
          <div className={GRID} role="status" aria-label="Loading clips">
            {Array.from({ length: 8 }, (_, i) => <ClipCardSkeleton key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200/70">
              <OndemandVideoOutlined style={{ fontSize: 30 }} className="text-gray-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-gray-900">
                {isFiltered ? 'No matching clips' : 'No clips yet'}
              </p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-gray-500">
                {isFiltered
                  ? 'Try a different search, status or date range.'
                  : 'A clip appears here once the AI confirms an accident and saves its recording.'}
              </p>
            </div>
            {isFiltered && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-full bg-[#008080] px-4 py-1.5 text-sm font-semibold text-white
                  transition hover:bg-teal-700 active:scale-95 motion-reduce:transition-none"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-8">
              {groups.map((group) => (
                <section key={`${group.label}-${group.items[0].id}`} aria-label={group.label}>
                  <h2 className="sticky top-0 z-10 -mx-1 mb-3 flex items-baseline gap-2 bg-gray-50/85 px-1 py-2
                    backdrop-blur-md">
                    <span className="text-lg font-semibold tracking-tight text-gray-900">{group.label}</span>
                    <span className="text-sm text-gray-400">{group.items.length}</span>
                  </h2>
                  <div className={GRID}>
                    {group.items.map((acc, i) => (
                      <div key={acc.id} className={`card-enter anim-delay-${Math.min(i, 5)}`}>
                        <ClipCard acc={acc} onPlay={() => setPlaying(acc)} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            {canLoadMore && (
              <div className="flex justify-center py-6">
                <button
                  type="button"
                  onClick={loadMore}
                  className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-gray-700 shadow-sm
                    ring-1 ring-black/5 transition hover:shadow active:scale-95 motion-reduce:transition-none
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008080]"
                >
                  Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Sheet open={playing !== null} onClose={() => setPlaying(null)} ariaLabel="Clip player">
        {playing && (
          <ClipPlayer
            key={playing.id}
            acc={playing}
            onDeleted={(id) => { setRemovedIds((prev) => new Set(prev).add(id)); setPlaying(null) }}
          />
        )}
      </Sheet>
    </div>
  )
}

export default ClipsPage
