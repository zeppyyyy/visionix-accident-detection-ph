const BASE = import.meta.env.VITE_API_URL ?? ''

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export interface DashboardMetrics {
  activeAccidents:   number
  resolvedCases:     number
  cameraOnline:      number
  cameraOffline:     number
  detectionAccuracy: string
  avgResponseMin:    number
  avgResponseDelta:  number
  responseTrend:     number[]
  incidentsByDay:    number[]
  lastIncidentDaysAgo: number
  resolvedByDay:     number[]
  avgResolutionHrs:  number
  detectionEvents:   number
  falsePositiveRate: number
  accuracyTrend:     (number | null)[]
  detectionsByDay:   number[]
}

export interface AlertItem {
  id:       string
  severity: 'critical' | 'warning' | 'info' | 'resolved'
  camera:   string
  message:  string
  minsAgo:  number
}

export interface Responder {
  id:     string
  name:   string
  role:   string
  status: 'available' | 'responding' | 'off-duty'
}

export interface PendingItem {
  id:      string
  camera:  string
  type:    string
  minsAgo: number
}

export const fetchDashboardMetrics  = () => get<DashboardMetrics>('/api/v1/dashboard/metrics')
export const fetchDashboardAlerts   = () => get<AlertItem[]>('/api/v1/dashboard/alerts')
export const fetchDashboardResponders = () => get<Responder[]>('/api/v1/dashboard/responders')
export const fetchDashboardPending  = () => get<PendingItem[]>('/api/v1/dashboard/pending')
