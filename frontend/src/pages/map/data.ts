// Types and fixed geographic constants only — all camera/incident/zone data comes from the API

export type CameraStatus    = 'online' | 'offline' | 'degraded'
export type IncidentSeverity = 'critical' | 'warning' | 'resolved'

export interface MapCamera {
  id:        string
  name:      string
  zone:      string
  status:    CameraStatus
  lat:       number | null
  lng:       number | null
  streamUrl: string
  protocol:  string
}

export interface MapIncident {
  id:          string
  title:       string
  description: string | null
  severity:    IncidentSeverity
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

// Fixed geographic config — not database data
export const MAP_CENTER:      [number, number] = [14.8335, 120.7310]
export const DISPATCH_CENTER: [number, number] = [14.8290, 120.7313]
