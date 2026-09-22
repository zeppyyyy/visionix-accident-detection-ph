const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export type TimeRange = '7D' | '30D' | '90D'

export interface IncidentRecord {
  id:          string
  title:       string
  severity:    'critical' | 'warning' | 'resolved'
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
  status:    'online' | 'degraded' | 'offline'
  uptime:    number
  incidents: number
  lastEvent: string
}

export interface DayPoint  { label: string; value: number }
export interface ZonePoint { name: string; value: number; color: string }
export interface DistPoint { label: string; count: number; fill: string }

export interface ReportsData {
  incidents:    IncidentRecord[]
  cameras:      CameraPerf[]
  trend:        DayPoint[]
  prevTrend:    DayPoint[]
  severity:     { critical: number; warning: number; resolved: number }
  prevSeverity: { critical: number; warning: number; resolved: number }
  zones:        ZonePoint[]
  responseDist: DistPoint[]
}

export const fetchReportsData = (range: TimeRange) =>
  get<ReportsData>(`/api/v1/reports/data?range=${range}`)

// ── Detection performance ─────────────────────────────────────────────────────

export interface PerfPoint {
  label: string
  value: number | null
}

export interface PerformanceData {
  truePositives:      number
  falsePositives:     number
  pending:            number
  totalDetections:    number
  precision:          number | null   // TP/(TP+FP) %
  f1Score:            number | null   // 2·P·R/(P+R) using estimated recall
  recallEst:          number | null   // TP/(TP+FP+pending) % — confirmed fraction of all detections
  falseAlarmRate:     number | null   // FP/(TP+FP) % — False Discovery Rate; true FPR needs TN
  avgResponseMin:     number | null   // minutes detection→human review
  prevPrecision:      number | null
  prevF1Score:        number | null
  prevRecallEst:      number | null
  prevFalseAlarmRate: number | null
  precisionTrend:     PerfPoint[]
  responseTimeTrend:  PerfPoint[]
}

export const fetchPerformanceData = (range: TimeRange) =>
  get<PerformanceData>(`/api/v1/reports/performance?range=${range}`)
