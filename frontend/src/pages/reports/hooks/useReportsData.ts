import { useState, useEffect } from 'react'
import {
  fetchReportsData, fetchPerformanceData,
  type ReportsData, type TimeRange, type PerformanceData,
} from '../../../api/reports'

export type { TimeRange }

export interface ReportsKpis {
  total:          number
  totalDelta:     number
  peakLabel:      string
  peakValue:      number
  avgResponseMin: string
  responseGood:   boolean
  avgUptime:      string
  uptimeDelta:    number
  offlineCount:   number
  degradedCount:  number
  resRate:        number
  resRateDelta:   number
  resolvedCount:  number
  pendingCount:   number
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
  const trend        = data.trend
  const total        = trend.reduce((s, d) => s + d.value, 0)
  const prevTotal    = data.prevTrend.reduce((s, d) => s + d.value, 0)
  const totalDelta   = total - prevTotal

  const avgUptime    = data.cameras.length > 0
    ? data.cameras.reduce((s, c) => s + c.uptime, 0) / data.cameras.length
    : 0
  const prevUptime   = 92.0
  const uptimeDelta  = +(avgUptime - prevUptime).toFixed(1)

  const allResponseMins = data.incidents.filter((i) => i.responseMin > 0).map((i) => i.responseMin)
  const avgResponse  = allResponseMins.length > 0
    ? allResponseMins.reduce((s, v) => s + v, 0) / allResponseMins.length
    : 0
  const prevResponse = 10.0
  const responseGood = avgResponse < prevResponse

  const peakIdx  = trend.length > 0
    ? trend.reduce((m, d, i, a) => (d.value > a[m].value ? i : m), 0)
    : 0

  const sev       = data.severity
  const prevSev   = data.prevSeverity
  const sevTotal  = sev.critical + sev.warning + sev.resolved
  const resRate   = sevTotal > 0 ? Math.round((sev.resolved / sevTotal) * 100) : 0
  const prevSevTotal = prevSev.critical + prevSev.warning + prevSev.resolved
  const prevResRate  = prevSevTotal > 0 ? Math.round((prevSev.resolved / prevSevTotal) * 100) : 0

  return {
    total,
    totalDelta,
    peakLabel:      trend[peakIdx]?.label ?? '—',
    peakValue:      trend[peakIdx]?.value ?? 0,
    avgResponseMin: avgResponse.toFixed(1),
    responseGood,
    avgUptime:      avgUptime.toFixed(1),
    uptimeDelta,
    offlineCount:   data.cameras.filter((c) => c.status === 'offline').length,
    degradedCount:  data.cameras.filter((c) => c.status === 'degraded').length,
    resRate,
    resRateDelta:   resRate - prevResRate,
    resolvedCount:  sev.resolved,
    pendingCount:   sev.critical + sev.warning,
  }
}

export const useReportsData = () => {
  const [range,   setRange]   = useState<TimeRange>('30D')
  const [data,    setData]    = useState<ReportsData>(EMPTY_DATA)
  const [perf,    setPerf]    = useState<PerformanceData>(EMPTY_PERF)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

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
  }, [range])

  return {
    range,
    setRange,
    loading,
    error,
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
