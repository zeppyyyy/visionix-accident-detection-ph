import { useCallback, useEffect, useState } from 'react'
import { fetchAccidents, type StoredAccident } from '../../../api/accidents'
import type { DateRange } from '../lib/period'

const POLL_MS   = 15_000
const PAGE_SIZE = 60
const MAX_LIMIT = 200 // backend caps `limit` at 200 (app/api/v1/accidents.py)

export type ClipOrder = 'newest' | 'oldest'

interface Query {
  range: DateRange
  order: ClipOrder
}

export const useClipsData = ({ range, order }: Query) => {
  // The date range is applied by the server, so an old month is found even when it is
  // far beyond the newest 200 clips.
  const since = range.since?.toISOString()
  const until = range.until?.toISOString()
  const key   = `${since ?? ''}|${until ?? ''}|${order}`

  const [clips,       setClips]       = useState<StoredAccident[]>([])
  const [rawCount,    setRawCount]    = useState(0)
  const [loadedKey,   setLoadedKey]   = useState<string | null>(null)
  const [pageState,   setPageState]   = useState({ key, limit: PAGE_SIZE })
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  // A new query starts again from the first page.
  const limit   = pageState.key === key ? pageState.limit : PAGE_SIZE
  const loading = loadedKey !== key

  const load = useCallback(async (fetchLimit: number) => {
    try {
      const data = await fetchAccidents({ limit: fetchLimit, since, until, order, has_clip: true })
      const arr  = Array.isArray(data) ? data : []
      setRawCount(arr.length)
      // Only entries with an actual replayable clip belong on this page.
      setClips(arr.filter((a) => !!a.clip_path))
      setLastUpdated(new Date())
    } catch { /* keep showing the last good data */ }
    finally { setLoadedKey(key) }
  }, [since, until, order, key])

  useEffect(() => {
    load(limit)
    const id = setInterval(() => load(limit), POLL_MS)
    return () => clearInterval(id)
  }, [load, limit])

  const loadMore = () =>
    setPageState({ key, limit: Math.min(limit + PAGE_SIZE, MAX_LIMIT) })
  // Approximate: if the last fetch came back "full", there may be more beyond it.
  const canLoadMore = rawCount >= limit && limit < MAX_LIMIT

  return {
    clips,
    loading,
    lastUpdated,
    refresh: () => load(limit),
    loadMore,
    canLoadMore,
  }
}
