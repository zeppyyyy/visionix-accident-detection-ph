const BASE = import.meta.env.VITE_API_URL ?? ''

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export interface MonitoringAlert {
  id:          string
  camera:      string
  type:        string
  severity:    'critical' | 'warning'
  detectedAt:  string
}

export const fetchMonitoringAlerts = () => get<MonitoringAlert[]>('/api/v1/monitoring/alerts')
