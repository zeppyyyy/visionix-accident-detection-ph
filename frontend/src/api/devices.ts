import type {
  ApiCamera, ApiZone, AddCameraPayload, AddCameraResponse, ProbeRequestPayload, ProbeResult,
} from '../types/device'

const BASE = import.meta.env.VITE_API_URL ?? ''

/** Width of dashboard/grid tile previews (the detail view asks for full HD by omitting the width). */
export const TILE_PREVIEW_WIDTH = 960

/**
 * Browser-preview MJPEG URL — shares the detection pipeline's single camera connection.
 * Omit `width` for the full-resolution (HD) preview; pass TILE_PREVIEW_WIDTH for grid tiles.
 */
export const getCameraStreamUrl = (cameraId: string, width?: number) =>
  `${BASE}/api/v1/devices/cameras/${cameraId}/proxy${width ? `?w=${width}` : ''}`

/**
 * Low-latency WHEP (WebRTC) URL — proxied through the authenticated API, not
 * MediaMTX directly. MediaMTX's WebRTC listener is loopback-only; this is the
 * only path a browser can reach it through, and it requires the same session
 * cookie every other camera route needs.
 */
export const getCameraWebrtcUrl = (cameraId: string) =>
  `${BASE}/api/v1/devices/cameras/${cameraId}/webrtc/whep`

const errorMessage = (body: unknown, status: number): string => {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string }
    return (first.msg ?? '').replace(/^Value error, /, '') || `HTTP ${status}`
  }
  if (detail && typeof detail === 'object') {
    const d = detail as { message?: string; hint?: string }
    const text = [d.message, d.hint].filter(Boolean).join(' ')
    if (text) return text
  }
  return `HTTP ${status}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(errorMessage(body, res.status))
  }
  return res.json() as Promise<T>
}

export const fetchZones = () =>
  request<ApiZone[]>('/api/v1/devices/zones')

export const fetchCameras = () =>
  request<ApiCamera[]>('/api/v1/devices/cameras')

export const probeCamera = (payload: ProbeRequestPayload) =>
  request<ProbeResult>('/api/v1/devices/cameras/probe', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const addCamera = (payload: AddCameraPayload) =>
  request<AddCameraResponse>('/api/v1/devices/cameras', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const deleteCamera = async (cameraId: string): Promise<void> => {
  const res = await fetch(`${BASE}/api/v1/devices/cameras/${cameraId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(errorMessage(body, res.status))
  }
}
