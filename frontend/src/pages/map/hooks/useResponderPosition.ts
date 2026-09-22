import { useState, useEffect, useRef } from 'react'

// Simulated dispatch traversal: 25 seconds to reach destination
const TRAVERSE_MS = 25_000

export const useResponderPosition = (routeCoords: [number, number][]) => {
  const [position, setPosition] = useState<[number, number] | null>(null)
  const [progress, setProgress] = useState(0)
  const startRef = useRef<number | null>(null)

  useEffect(() => {
    if (routeCoords.length < 2) {
      setPosition(null)
      setProgress(0)
      return
    }

    startRef.current = Date.now()

    const tick = () => {
      const elapsed = Date.now() - (startRef.current ?? Date.now())
      const t = Math.min(elapsed / TRAVERSE_MS, 1)
      setProgress(t)

      const raw = t * (routeCoords.length - 1)
      const idx = Math.min(Math.floor(raw), routeCoords.length - 2)
      const frac = raw - Math.floor(raw)

      const [lat1, lng1] = routeCoords[idx]
      const [lat2, lng2] = routeCoords[idx + 1]
      setPosition([lat1 + (lat2 - lat1) * frac, lng1 + (lng2 - lng1) * frac])
    }

    const id = setInterval(tick, 120) // ~8fps — smooth enough for simulated movement
    tick()
    return () => clearInterval(id)
  }, [routeCoords])

  return { position, progress }
}
