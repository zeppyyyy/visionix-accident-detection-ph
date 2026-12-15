// Types only — all values come from the API via useReportsData
export type TimeRange    = '7D' | '30D' | '90D' | '1Y'
export type Severity     = 'critical' | 'warning' | 'resolved'
export type CameraStatus = 'online' | 'degraded' | 'offline'

export interface IncidentRecord {
  id:          string
  title:       string
  severity:    Severity
  camera:      string
  zone:        string
  date:        string
  responseMin: number
  status:      'open' | 'resolved'
  plates:      string[]
  clip:        string | null
}

export interface CameraPerf {
  name:      string
  zone:      string
  status:    CameraStatus
  uptime:    number
  incidents: number
  lastEvent: string
}

export interface DayPoint {
  label: string
  value: number
}
