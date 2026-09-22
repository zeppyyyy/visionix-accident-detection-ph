import { useState, useEffect, useRef } from 'react'
import { useRecentAccidents } from '../../../contexts/DetectionContext'

const TOAST_MS = 6_000

export interface MonitoringAlert {
  id:       string
  camera:   string
  type:     string
  severity: 'critical' | 'warning'
}

export const useMonitoringAlerts = () => {
  const recent = useRecentAccidents()
  const [toast, setToast]   = useState<MonitoringAlert | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>()
  const seenRef  = useRef(new Set<string>())

  useEffect(() => {
    const confirmed = recent.filter((r) => r.event.status === 'confirmed')
    if (!confirmed.length) return
    const latest = confirmed[0]
    const key = `${latest.cameraId}/${latest.timestamp}`
    if (seenRef.current.has(key)) return
    seenRef.current.add(key)

    const desc =
      latest.event.vehicles
        ?.map((v: { color?: string; class?: string }) =>
          [v.color, v.class].filter(Boolean).join(' '))
        .join(' vs ') || 'Vehicle collision'

    setToast({ id: key, camera: latest.cameraId, type: desc, severity: 'critical' })
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setToast(null), TOAST_MS)
  }, [recent])

  const dismiss = () => {
    clearTimeout(timerRef.current)
    setToast(null)
  }

  // alertCameraIds for sidebar highlighting (recent confirmed cameras)
  const alertCameraIds = new Set(
    recent.filter((r) => r.event.status === 'confirmed').map((r) => r.cameraId),
  )

  return { toast, dismiss, alertCameraIds }
}
