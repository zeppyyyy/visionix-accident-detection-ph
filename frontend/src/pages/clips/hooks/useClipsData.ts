import { useCallback, useEffect, useState } from 'react'
import { fetchAccidents, type StoredAccident } from '../../../api/accidents'

const POLL_MS   = 15_000
const PAGE_SIZE = 60
const MAX_LIMIT = 200 // backend caps `limit` at 200 (app/api/v1/accidents.py)

export const useClipsData = () => {
  const [clips,       setClips]       = useState<StoredAccident[]>([])
  const [rawCount,    setRawCount]    = useState(0)
  const [loading,     setLoading]     = useState(true)
  const [limit,       setLimit]       = useState(PAGE_SIZE)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const load = useCallback(async (fetchLimit: number) => {
    try {
      const data = await fetchAccidents({ limit: fetchLimit })
      const arr  = Array.isArray(data) ? data : []
      setRawCount(arr.length)
      // Only entries with an actual replayable clip belong on this page.
      setClips(arr.filter((a) => !!a.clip_path))
      setLastUpdated(new Date())
    } catch { /* keep showing the last good data */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    load(limit)
    const id = setInterval(() => load(limit), POLL_MS)
    return () => clearInterval(id)
  }, [load, limit])

  const loadMore = () => setLimit((l) => Math.min(l + PAGE_SIZE, MAX_LIMIT))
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
