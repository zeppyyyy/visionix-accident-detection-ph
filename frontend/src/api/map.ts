const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export interface MapCamera {
  id:        string
  name:      string
  zone:      string
  status:    'online' | 'offline' | 'degraded'
  lat:       number | null
  lng:       number | null
  streamUrl: string
  protocol:  string
}

export interface MapIncident {
  id:          string
  title:       string
  description: string | null
  severity:    'critical' | 'warning' | 'resolved'
  camera:      string
  lat:         number | null
  lng:         number | null
  time:        string
  active:      boolean
}

export interface MapZone {
  id:           number
  name:         string
  camera_count: number
}

export const fetchMapCameras   = () => get<MapCamera[]>('/api/v1/map/cameras')
export const fetchMapIncidents = () => get<MapIncident[]>('/api/v1/map/incidents')
export const fetchMapZones     = () => get<MapZone[]>('/api/v1/map/zones')
