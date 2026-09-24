import { KpiCard }           from './KpiCard'
import type { ReportsKpis }  from '../hooks/useReportsData'
import type { DayPoint, TimeRange } from '../data'

const RANGE_LABEL: Record<TimeRange, string> = {
  '7D':  'vs prev 7D',
  '30D': 'vs prev 30D',
  '90D': 'vs prev 90D',
}

const SvgBar = ({ pct, color }: { pct: number; color: string }) => (
  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
    <svg viewBox="0 0 100 6" preserveAspectRatio="none" width="100%" height="6" aria-hidden="true">
      <rect x={0} y={0} width={Math.min(pct, 100).toFixed(1)} height={6} rx={3} fill={color} />
    </svg>
  </div>
)

interface KpiStripProps {
  kpis:  ReportsKpis
  range: TimeRange
  trend: DayPoint[]
}

export const KpiStrip = ({ kpis, range, trend }: KpiStripProps) => {
  const vs = RANGE_LABEL[range]

  const totalDelta   = kpis.totalDelta ?? 0
  const resRateDelta = kpis.resRateDelta ?? 0
  const resRate      = kpis.resRate ?? 0

  // Mini bar chart data — last 14 points max
  const miniData = trend.slice(-Math.min(trend.length, 14))
  const N        = miniData.length
  const STEP     = 140 / N
  const BAR_W    = Math.min(12, Math.max(5, STEP - 3))
  const VH       = 22
  const maxV     = Math.max(...miniData.map((d) => d.value), 1)

  const responsePct = Math.min((parseFloat(kpis.avgResponseMin) / 10) * 100, 100)
  const uptimePct   = parseFloat(kpis.avgUptime)

  return (
    <div className="grid grid-cols-4 gap-3">

      {/* Total Incidents */}
      <KpiCard
        label="Total Incidents"
        value={kpis.total}
        delta={{ text: `${totalDelta > 0 ? '+' : ''}${totalDelta} ${vs}`, good: totalDelta <= 0 }}
        sub={`Peak: ${kpis.peakValue} incidents · ${kpis.peakLabel}`}
        visual={
          <svg viewBox={`0 0 140 ${VH}`} width="100%" aria-label="Incident history">
            {miniData.map((d, i) => {
              const h    = d.value > 0 ? Math.max((d.value / maxV) * (VH - 4), 5) : 2
              const x    = i * STEP + (STEP - BAR_W) / 2
              const isLatest = i === miniData.length - 1
              return (
                <rect
                  key={i}
                  x={x.toFixed(1)}
                  y={(VH - h).toFixed(1)}
                  width={BAR_W.toFixed(1)}
                  height={h.toFixed(1)}
                  rx={1.5}
                  fill={isLatest ? '#008080' : d.value > 0 ? '#D1D5DB' : '#F3F4F6'}
                />
              )
            })}
          </svg>
        }
        className="card-enter anim-delay-0"
      />

      {/* Avg Response Time */}
      <KpiCard
        label="Avg Response Time"
        value={`${kpis.avgResponseMin}m`}
        delta={{ text: kpis.responseGood ? '↓ Faster' : '↑ Slower', good: kpis.responseGood }}
        sub="Target: under 10 min"
        visual={
          <div>
            <SvgBar pct={responsePct} color={kpis.responseGood ? '#34d399' : '#f59e0b'} />
            <div className="flex justify-between mt-1">
              <span className="text-[9px] text-gray-300">0</span>
              <span className="text-[9px] text-gray-400">10 min</span>
            </div>
          </div>
        }
        className="card-enter anim-delay-1"
      />

      {/* Camera Uptime */}
      <KpiCard
        label="Camera Uptime"
        value={`${kpis.avgUptime}%`}
        delta={{ text: `${kpis.uptimeDelta >= 0 ? '+' : ''}${kpis.uptimeDelta}% ${vs}`, good: kpis.uptimeDelta >= 0 }}
        sub={`${kpis.offlineCount} offline · ${kpis.degradedCount} degraded`}
        visual={<SvgBar pct={uptimePct} color={uptimePct >= 95 ? '#008080' : '#f59e0b'} />}
        className="card-enter anim-delay-2"
      />

      {/* Resolution Rate */}
      <KpiCard
        label="Resolution Rate"
        value={`${resRate}%`}
        delta={{ text: `${resRateDelta >= 0 ? '+' : ''}${resRateDelta}% ${vs}`, good: resRateDelta >= 0 }}
        sub={`${kpis.resolvedCount} resolved · ${kpis.pendingCount} pending`}
        visual={<SvgBar pct={resRate} color="#008080" />}
        className="card-enter anim-delay-3"
      />

    </div>
  )
}

export default KpiStrip
