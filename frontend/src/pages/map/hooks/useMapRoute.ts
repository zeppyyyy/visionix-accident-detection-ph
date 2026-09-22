import { useState, useEffect } from 'react'

const OSRM = 'https://router.project-osrm.org/route/v1/driving'

export interface RouteMeta {
  distance: number // metres
  duration: number // seconds
}

export const useMapRoute = (
  origin: [number, number],
  destination: [number, number] | null,
) => {
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([])
  const [routeMeta,   setRouteMeta]   = useState<RouteMeta | null>(null)
  const [loading,     setLoading]     = useState(false)

  const destLat = destination?.[0] ?? null
  const destLng = destination?.[1] ?? null

  useEffect(() => {
    if (destLat === null || destLng === null) {
      setRouteCoords([])
      setRouteMeta(null)
      return
    }

    let cancelled = false
    setLoading(true)

    const url =
      `${OSRM}/${origin[1]},${origin[0]};${destLng},${destLat}` +
      '?geometries=geojson&overview=full'

    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.routes?.length) {
          const route = data.routes[0]
          const coords: [number, number][] = route.geometry.coordinates.map(
            ([lng, lat]: [number, number]) => [lat, lng],
          )
          setRouteCoords(coords)
          setRouteMeta({ distance: route.distance, duration: route.duration })
        }
      })
      .catch(() => {
        if (!cancelled) { setRouteCoords([]); setRouteMeta(null) }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [origin[0], origin[1], destLat, destLng]) // eslint-disable-line react-hooks/exhaustive-deps

  return { routeCoords, routeMeta, loading }
}
