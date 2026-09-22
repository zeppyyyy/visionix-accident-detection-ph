import type { AccidentVehicle } from './detection'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export interface StoredAccident {
  id:                  number
  camera_id:           string
  detected_at:         string
  status:              'confirmed' | 'pending' | 'rejected' | 'escalated' | 'cleared' | 'dispatched'
  zone_name:           string | null
  vehicles:            AccidentVehicle[]
  vehicle_types:       string[]          // unique class names, e.g. ["car","person"]
  collision_bbox:      [number, number, number, number] | null
  snapshot_path:       string | null
  clip_path:           string | null
  confidence:          number
  confirmed_threshold: number
  involves_person:     boolean
  frame_w:             number
  frame_h:             number
}

export type ReviewAction = 'confirm' | 'reject' | 'escalate' | 'clear' | 'dispatch'

export const fetchAccidents = (params?: { limit?: number; camera_id?: string; status?: string }) => {
  const q = new URLSearchParams()
  if (params?.limit)     q.set('limit',     String(params.limit))
  if (params?.camera_id) q.set('camera_id', params.camera_id)
  if (params?.status)    q.set('status',    params.status)
  return fetch(`${BASE}/api/v1/accidents?${q}`)
    .then((r) => r.json() as Promise<StoredAccident[]>)
}

export const fetchConfirmedAccidents = (limit = 50) =>
  fetch(`${BASE}/api/v1/accidents/confirmed?limit=${limit}`)
    .then((r) => r.json() as Promise<StoredAccident[]>)

export const fetchPendingAccidents = (limit = 50) =>
  fetch(`${BASE}/api/v1/accidents/pending?limit=${limit}`)
    .then((r) => r.json() as Promise<StoredAccident[]>)

export const fetchAccident = (id: number) =>
  fetch(`${BASE}/api/v1/accidents/${id}`)
    .then((r) => r.json() as Promise<StoredAccident>)

export const reviewAccident = (id: number, action: ReviewAction) =>
  fetch(`${BASE}/api/v1/accidents/${id}/review`, {
    method:  'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ action }),
  }).then((r) => r.json() as Promise<StoredAccident>)

// Prefer the direct static path (no DB round-trip, faster).
// Falls back to the API endpoint when only the numeric id is known.
export const getSnapshotUrl = (id: number, snapshotPath?: string | null) =>
  snapshotPath ? `${BASE}/snapshots/${snapshotPath}` : `${BASE}/api/v1/accidents/${id}/snapshot`

export const getClipUrl = (id: number, clipPath?: string | null) =>
  clipPath ? `${BASE}/clips/${clipPath}` : `${BASE}/api/v1/accidents/${id}/clip`
