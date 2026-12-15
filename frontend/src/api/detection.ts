const BASE    = import.meta.env.VITE_API_URL ?? ''
const WS_BASE = BASE
  ? BASE.replace(/^http/, 'ws')
  : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`

export interface DetectionResult {
  class:       string
  confidence:  number
  bbox:        [number, number, number, number]  // [x1, y1, x2, y2] in frame coords
  plate:       string
  speed_px_s?: number | null   // pixels/second; null until the vehicle has a tracked history
}

export interface AccidentVehicle {
  class:    string
  color?:   string | null
  plate:    string
  bbox:     [number, number, number, number]
  track_id: number
}

export interface AccidentDetection {
  status:         'confirmed' | 'pending'
  confidence:     number
  collision_bbox: [number, number, number, number]
  vehicles:       AccidentVehicle[]
  zone_name:      string
  kind?:          'collision' | 'sudden_stop'
}

export interface DetectionFrame {
  camera_id:  string
  timestamp:  string
  frame_size: [number, number]  // [width, height] of the source frame
  detections: DetectionResult[]
  accidents:  AccidentDetection[]
}

export interface StoredEvent {
  id:          number
  camera_id:   string
  detected_at: string
  class:       string
  confidence:  number
  bbox:        [number, number, number, number] | null
  plate:       string | null
  frame_size:  [number, number] | null
}

export const getDetectionWsUrl = (cameraId: string) =>
  `${WS_BASE}/api/v1/detection/ws/${cameraId}`

export const fetchDetectionEvents = (cameraId: string, limit = 50) =>
  fetch(`${BASE}/api/v1/detection/events/${cameraId}?limit=${limit}`)
    .then((r) => r.json() as Promise<StoredEvent[]>)

export const fetchPlateHistory = (cameraId: string, limit = 20) =>
  fetch(`${BASE}/api/v1/detection/plates/${cameraId}?limit=${limit}`)
    .then((r) => r.json() as Promise<{ id: number; plate: string; class: string; detected_at: string }[]>)
