import type { DayPoint } from '../data'
import { Card } from '../../../components/ui/Card'

const PAD = { l: 44, r: 28, t: 28, b: 36 }
const VW  = 640
const VH  = 200
const PW  = VW - PAD.l - PAD.r
const PH  = VH - PAD.t - PAD.b
const TICK_COUNT = 4

const makePath = (pts: { x: number; y: number }[]): string =>
  pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cpx  = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cpx},${prev.y.toFixed(1)} ${cpx},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }, '')

interface TrendChartProps {
  data:     DayPoint[]
  prevData: DayPoint[]
}

export const TrendChart = ({ data, prevData }: TrendChartProps) => {
  if (data.length < 2) return null

  const maxVal     = Math.max(...data.map((d) => d.value), ...prevData.map((d) => d.value), 1)
  const roundedMax = Math.ceil(maxVal / 2) * 2
  const avgVal     = data.reduce((s, d) => s + d.value, 0) / data.length

  const toY = (v: number) => PAD.t + PH - (v / roundedMax) * PH

  const pts = data.map((d, i) => ({
    x:     PAD.l + (i / (data.length - 1)) * PW,
    y:     toY(d.value),
    label: d.label,
    value: d.value,
  }))

  const prevPts = prevData.map((d, i) => ({
    x: PAD.l + (i / (prevData.length - 1)) * PW,
    y: toY(d.value),
  }))

  const line     = makePath(pts)
  const prevLine = makePath(prevPts)
  const bottomY  = (PAD.t + PH).toFixed(1)
  const area     = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${bottomY} L ${pts[0].x.toFixed(1)},${bottomY} Z`
  const animKey  = `${data.length}-${data[0].value}-${data[data.length - 1].value}`

  const avgY    = toY(avgVal)
  const peakIdx = pts.reduce((m, _, i) => pts[i].y < pts[m].y ? i : m, 0)
  const peak    = pts[peakIdx]

  const showLabel = (i: number) => {
    if (data.length <= 7) return true
    const step = Math.ceil(data.length / 6)
    return i === 0 || i === data.length - 1 || i % step === 0
  }

  const yTicks = Array.from({ length: TICK_COUNT }, (_, i) => {
    const val = Math.round((i / (TICK_COUNT - 1)) * roundedMax)
    return { val, y: toY(val) }
  }).reverse()

  return (
    <Card padded={false} className="p-3 card-enter anim-delay-1">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Incident Trend</h3>
          <p className="text-[10px] text-gray-400 mt-0.5">
            Peak this period: <span className="font-medium text-gray-600">{data[peakIdx].value} incidents</span>
            {' · '}avg <span className="font-medium text-gray-600">{avgVal.toFixed(1)}</span> / period
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-1.5">
            <svg width="18" height="8" aria-hidden="true">
              <line x1={0} y1={4} x2={18} y2={4} stroke="#d1d5db" strokeWidth="1.5" strokeDasharray="3 2" />
            </svg>
            <span className="text-[10px] text-gray-400">Prev period</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 bg-[#008080] rounded-full" />
            <span className="text-[10px] text-gray-600 font-medium">This period</span>
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="Incident trend chart">
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#008080" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#008080" stopOpacity="0"    />
          </linearGradient>
        </defs>

        {/* Y-axis grid lines + labels */}
        {yTicks.map((t) => (
          <g key={t.val}>
            <line
              x1={PAD.l} y1={t.y} x2={VW - PAD.r} y2={t.y}
              stroke={t.val === 0 ? '#e5e7eb' : '#f3f4f6'}
              strokeWidth="1"
              strokeDasharray={t.val === 0 ? undefined : '4 3'}
            />
            <text x={PAD.l - 8} y={t.y + 4} fontSize="9" fill="#9ca3af" textAnchor="end">
              {t.val}
            </text>
          </g>
        ))}

        {/* Average reference line */}
        <line
          x1={PAD.l} y1={avgY} x2={VW - PAD.r} y2={avgY}
          stroke="#e5e7eb" strokeWidth="1" strokeDasharray="3 3"
        />
        <text x={VW - PAD.r + 4} y={avgY + 3.5} fontSize="8" fill="#d1d5db">avg</text>

        {/* Previous period — static, no animation (appears as background context) */}
        <path
          d={prevLine}
          fill="none"
          stroke="#d1d5db"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="5 3"
        />

        {/* Current period — animated draw on mount / range change */}
        <g key={animKey}>
          <path d={area} fill="url(#trendGrad)" className="trend-area" />
          <path
            d={line}
            fill="none"
            stroke="#008080"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength="1"
            className="trend-line"
          />

          {/* Peak annotation */}
          <circle cx={peak.x} cy={peak.y} r={5} fill="white" stroke="#008080" strokeWidth="1.5" />
          <circle cx={peak.x} cy={peak.y} r={2.5} fill="#008080" />
          <text x={peak.x} y={peak.y - 10} textAnchor="middle" fontSize="9" fontWeight="600" fill="#008080">
            {data[peakIdx].value}
          </text>

          {/* X-axis labels */}
          {pts.map((p, i) =>
            showLabel(i) ? (
              <text key={i} x={p.x} y={VH - 6} fontSize="9" fill="#9ca3af" textAnchor="middle">
                {p.label}
              </text>
            ) : null
          )}
        </g>
      </svg>
    </Card>
  )
}

export default TrendChart
