import { useState, useEffect } from 'react'
import {
  fetchDashboardMetrics, fetchDashboardAlerts,
  fetchDashboardResponders, fetchDashboardPending,
  type DashboardMetrics, type AlertItem, type Responder, type PendingItem,
} from '../../../api/dashboard'

export type { DashboardMetrics, AlertItem, Responder, PendingItem }

export interface SystemComponent {
  name:   string
  status: 'healthy' | 'warning' | 'offline'
  detail: string
  pct:    number
}

export interface DashboardData extends DashboardMetrics {
  responders:       Responder[]
  alerts:           AlertItem[]
  pendingItems:     PendingItem[]
  systemComponents: SystemComponent[]
  loading:          boolean
  error:            string | null
}

const EMPTY_METRICS: DashboardMetrics = {
  activeAccidents:     0,
  resolvedCases:       0,
  cameraOnline:        0,
  cameraOffline:       0,
  detectionAccuracy:   '—',
  avgResponseMin:      0,
  avgResponseDelta:    0,
  responseTrend:       [0, 0, 0, 0, 0, 0, 0],
  incidentsByDay:      [0, 0, 0, 0, 0, 0, 0],
  lastIncidentDaysAgo: 999,
  resolvedByDay:       [0, 0, 0, 0, 0, 0, 0],
  avgResolutionHrs:    0,
  detectionEvents:     0,
  falsePositiveRate:   0,
  accuracyTrend:       [null, null, null, null, null, null, null],
  detectionsByDay:     [0, 0, 0, 0, 0, 0, 0],
}

export const useDashboardData = (): DashboardData => {
  const [metrics,    setMetrics]    = useState<DashboardMetrics>(EMPTY_METRICS)
  const [alerts,     setAlerts]     = useState<AlertItem[]>([])
  const [responders, setResponders] = useState<Responder[]>([])
  const [pending,    setPending]    = useState<PendingItem[]>([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [m, a, r, p] = await Promise.all([
          fetchDashboardMetrics(),
          fetchDashboardAlerts(),
          fetchDashboardResponders(),
          fetchDashboardPending(),
        ])
        if (cancelled) return
        setMetrics(m)
        setAlerts(a)
        setResponders(r)
        setPending(p)
        setError(null)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const systemComponents: SystemComponent[] = [
    {
      name:   'Cameras',
      status: metrics.cameraOffline > 0 ? 'warning' : 'healthy',
      detail: `${metrics.cameraOnline} online · ${metrics.cameraOffline} offline`,
      pct:    metrics.cameraOnline + metrics.cameraOffline > 0
        ? Math.round((metrics.cameraOnline / (metrics.cameraOnline + metrics.cameraOffline)) * 100)
        : 100,
    },
    { name: 'AI Model', status: 'healthy', detail: metrics.detectionAccuracy + ' accuracy', pct: 98  },
    { name: 'Server',   status: 'healthy', detail: 'CPU 23% · RAM 41%',                     pct: 100 },
    { name: 'Network',  status: 'healthy', detail: 'Latency 12 ms',                          pct: 100 },
    { name: 'Storage',  status: 'warning', detail: '68% used · 128 GB free',                 pct: 68  },
  ]

  return {
    ...metrics,
    responders,
    alerts,
    pendingItems: pending,
    systemComponents,
    loading,
    error,
  }
}
