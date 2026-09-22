import type { ApiCamera, ApiZone, AddCameraPayload, AddCameraResponse } from '../types/device'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

/**
 * Browser-preview MJPEG URL — shares the detection pipeline's single camera
 * connection (backend `/proxy` route) rather than opening a second one.
 */
export const getCameraStreamUrl = (cameraId: string) =>
  `${BASE}/api/v1/devices/cameras/${cameraId}/proxy`

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as { detail?: string }).detail ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const fetchZones = () =>
  request<ApiZone[]>('/api/v1/devices/zones')

export const fetchCameras = () =>
  request<ApiCamera[]>('/api/v1/devices/cameras')

export const addCamera = (payload: AddCameraPayload) =>
  request<AddCameraResponse>('/api/v1/devices/cameras', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const deleteCamera = async (cameraId: string): Promise<void> => {
  const res = await fetch(
    `${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/v1/devices/cameras/${cameraId}`,
    { method: 'DELETE', headers: { 'Content-Type': 'application/json' } },
  )
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as { detail?: string }).detail ?? `HTTP ${res.status}`)
  }
}
