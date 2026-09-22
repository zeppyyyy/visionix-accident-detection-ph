// Types only — all values come from the API via DeviceContext and useMonitoringAlerts

export type CameraStatus = 'online' | 'offline' | 'degraded'

export interface ActiveAlert {
  id:         string
  camera:     string
  type:       string
  severity:   'critical' | 'warning'
  detectedAt: string
}
