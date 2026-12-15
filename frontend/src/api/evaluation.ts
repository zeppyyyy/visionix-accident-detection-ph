const BASE = import.meta.env.VITE_API_URL ?? ''

export interface EvalMetric {
  key:    string
  group:  string
  label:  string
  value:  number | null
  unit:   string
  status: 'measured' | 'not_measured'
  source: string
  note:   string
}

export interface PlateBucket {
  label:    string
  verified: number
  correct:  number
  accuracy: number | null
}

export interface DistanceRecord {
  id:          number
  label:       string
  value:       number | null
  unit:        string | null
  conditions:  string | null
  recorded_at: string
}

export interface EvaluationSummary {
  generated_at:       string
  days:               number
  metrics:            EvalMetric[]
  plate_buckets:      PlateBucket[]
  detection_distance: DistanceRecord[]
  outages:            { count: number; total_seconds: number; cameras: number }
}

export interface PlateRead {
  id:         number
  camera_id:  string
  read_at:    string
  plate_text: string
  crop_width: number
  true_plate: string | null
  verified:   boolean
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api/v1/evaluation${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const body = await res.json().catch(() => null) as { detail?: unknown } | null
  if (!res.ok) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Something went wrong. Please try again.')
  }
  return body as T
}

export const fetchEvaluationSummary = (days: number) =>
  request<EvaluationSummary>(`/summary?days=${days}`)

export const createEvaluationRecord = (payload: {
  kind: 'detection_distance' | 'ground_truth_review' | 'other'
  label: string
  value_number?: number | null
  unit?: string | null
  conditions?: string | null
}) => request<DistanceRecord>('/records', { method: 'POST', body: JSON.stringify(payload) })

export const fetchPlateReads = () => request<PlateRead[]>('/plate-reads?unverified=true&limit=50')

export const verifyPlateRead = (id: number, truePlate: string) =>
  request<PlateRead>(`/plate-reads/${id}`, { method: 'PATCH', body: JSON.stringify({ true_plate: truePlate }) })
