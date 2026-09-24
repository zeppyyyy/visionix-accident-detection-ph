import { useState, useEffect, useCallback } from 'react'
import {
  fetchReportsData, fetchPerformanceData,
  type ReportsData, type TimeRange, type PerformanceData,
} from '../../../api/reports'

export type { TimeRange }

export interface ReportsKpis {
  total:            number
  /** this period − previous period; null when the API returned no previous-period series */
  totalDelta:       number | null
  peakLabel:        string
  peakValue:        number
  avgUptime:        string
  cameraCount:      number
  offlineCount:     number
  degradedCount:    number
  /** percent 0-100; null when there are no incidents */
  resRate:          number | null
  resRateDelta:     number | null
  resolvedCount:    number
  unresolvedCount:  number
  unresolvedDelta:  number | null

  // ── deprecated: removed in Task 11 together with the old KpiStrip ──
  avgResponseMin:   string
  responseGood:     boolean
  uptimeDelta:      number
  pendingCount:     number
}

const EMPTY_PERF: PerformanceData = {
  truePositives: 0, falsePositives: 0, pending: 0, totalDetections: 0,
  precision: null, f1Score: null, recallEst: null, falseAlarmRate: null,
  avgResponseMin: null, prevPrecision: null, prevF1Score: null,
  prevRecallEst: null, prevFalseAlarmRate: null,
  precisionTrend: [], responseTimeTrend: [],
}

const EMPTY_DATA: ReportsData = {
  incidents:    [],
  cameras:      [],
  trend:        [],
  prevTrend:    [],
  severity:     { critical: 0, warning: 0, resolved: 0 },
  prevSeverity: { critical: 0, warning: 0, resolved: 0 },
  zones:        [],
  responseDist: [],
}

function computeKpis(data: ReportsData): ReportsKpis {
  const trend      = data.trend
  const total      = trend.reduce((s, d) => s + d.value, 0)
  const hasPrev    = data.prevTrend.length > 0
  const prevTotal  = data.prevTrend.reduce((s, d) => s + d.value, 0)

  const avgUptime  = data.cameras.length > 0
    ? data.cameras.reduce((s, c) => s + c.uptime, 0) / data.cameras.length
    : 0

  const peakIdx = trend.length > 0
    ? trend.reduce((m, d, i, a) => (d.value > a[m].value ? i : m), 0)
    : 0

  const sev          = data.severity
  const prevSev      = data.prevSeverity
  const sevTotal     = sev.critical + sev.warning + sev.resolved
  const prevSevTotal = prevSev.critical + prevSev.warning + prevSev.resolved
  const resRate      = sevTotal > 0 ? Math.round((sev.resolved / sevTotal) * 100) : null
  const prevResRate  = prevSevTotal > 0 ? Math.round((prevSev.resolved / prevSevTotal) * 100) : null
  const unresolved     = sev.critical + sev.warning
  const prevUnresolved = prevSev.critical + prevSev.warning

  // deprecated values — same (fake-baseline) logic as before, deleted in Task 11
  const responseMins = data.incidents.filter((i) => i.responseMin > 0).map((i) => i.responseMin)
  const avgResponse  = responseMins.length > 0
    ? responseMins.reduce((s, v) => s + v, 0) / responseMins.length
    : 0

  return {
    total,
    totalDelta:      hasPrev ? total - prevTotal : null,
    peakLabel:       trend[peakIdx]?.label ?? '—',
    peakValue:       trend[peakIdx]?.value ?? 0,
    avgUptime:       avgUptime.toFixed(1),
    cameraCount:     data.cameras.length,
    offlineCount:    data.cameras.filter((c) => c.status === 'offline').length,
    degradedCount:   data.cameras.filter((c) => c.status === 'degraded').length,
    resRate,
    resRateDelta:    resRate !== null && prevResRate !== null ? resRate - prevResRate : null,
    resolvedCount:   sev.resolved,
    unresolvedCount: unresolved,
    unresolvedDelta: prevSevTotal > 0 ? unresolved - prevUnresolved : null,

    avgResponseMin:  avgResponse.toFixed(1),
    responseGood:    avgResponse < 10.0,
    uptimeDelta:     +(avgUptime - 92.0).toFixed(1),
    pendingCount:    unresolved,
  }
}

export const useReportsData = () => {
  const [range,   setRange]   = useState<TimeRange>('30D')
  const [data,    setData]    = useState<ReportsData>(EMPTY_DATA)
  const [perf,    setPerf]    = useState<PerformanceData>(EMPTY_PERF)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [nonce,   setNonce]   = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([fetchReportsData(range), fetchPerformanceData(range)])
      .then(([d, p]) => {
        if (cancelled) return
        setData(d)
        setPerf(p)
        setError(null)
      })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [range, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  return {
    range,
    setRange,
    loading,
    error,
    reload,
    kpis:         computeKpis(data),
    trend:        data.trend,
    prevTrend:    data.prevTrend,
    severity:     data.severity,
    prevSeverity: data.prevSeverity,
    responseDist: data.responseDist,
    zones:        data.zones,
    cameras:      data.cameras,
    incidents:    data.incidents,
    performance:  perf,
  }
}
