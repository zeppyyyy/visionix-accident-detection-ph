import type { PerformanceData, PerfPoint } from '../../../api/reports'

// ── Metric card ───────────────────────────────────────────────────────────────

interface MetricCardProps {
  label:       string
  value:       number | null
  unit?:       string
  prevValue?:  number | null
  description: string
  accentColor: string
  lowerIsBetter?: boolean
}

const MetricCard = ({
  label, value, unit = '%', prevValue, description, accentColor, lowerIsBetter = false,
}: MetricCardProps) => {
  const delta     = value != null && prevValue != null ? +(value - prevValue).toFixed(1) : null
  const deltaGood = delta !== null ? (lowerIsBetter ? delta <= 0 : delta >= 0) : null

  return (
    <div
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex flex-col"
      style={{ borderTop: `3px solid ${accentColor}` }}
    >
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em] mb-2">
        {label}
      </span>

      <span className="text-[2rem] font-bold leading-none text-gray-900 tabular-nums">
        {value != null ? `${value.toFixed(1)}${unit}` : '—'}
      </span>

      {delta !== null && (
        <span className={`text-[10px] font-semibold mt-1 ${
          deltaGood ? 'text-emerald-600' : 'text-red-500'
        }`}>
          {delta >= 0 ? '+' : ''}{delta}% vs prev
        </span>
      )}

      <p className="text-[9px] text-gray-400 mt-auto pt-2 leading-relaxed">{description}</p>
    </div>
  )
}

// ── Precision trend chart ─────────────────────────────────────────────────────

const PAD = { l: 36, r: 16, t: 20, b: 28 }
const VW  = 560
const VH  = 120
const PW  = VW - PAD.l - PAD.r
const PH  = VH - PAD.t - PAD.b

const PrecisionTrend = ({ data, rtData }: { data: PerfPoint[]; rtData: PerfPoint[] }) => {
  if (data.length < 2) {
    return (
      <div className="flex items-center justify-center h-28 text-[11px] text-gray-400">
        Not enough reviewed events to plot trend
      </div>
    )
  }

  const validPrec = data.filter((d) => d.value !== null)
  const validRt   = rtData.filter((d) => d.value !== null)
  const maxRt     = validRt.length > 0 ? Math.max(...validRt.map((d) => d.value!), 1) : 1

  const toY    = (v: number) => PAD.t + PH - (v / 100) * PH
  const toYRt  = (v: number) => PAD.t + PH - Math.min(v / maxRt, 1) * PH
  const xOf    = (i: number) => PAD.l + (i / (data.length - 1)) * PW

  // Build segments for precision line (break on null)
  const precSegments: { x: number; y: number }[][] = []
  let seg: { x: number; y: number }[] = []
  data.forEach((d, i) => {
    if (d.value !== null) {
      seg.push({ x: xOf(i), y: toY(d.value) })
    } else if (seg.length > 0) {
      precSegments.push(seg)
      seg = []
    }
  })
  if (seg.length > 0) precSegments.push(seg)

  const makeLine = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  const showLabel = (i: number) => {
    if (data.length <= 7) return true
    const step = Math.ceil(data.length / 6)
    return i === 0 || i === data.length - 1 || i % step === 0
  }

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="Precision trend">
      {/* 90% reference line */}
      <line
        x1={PAD.l} y1={toY(90)} x2={VW - PAD.r} y2={toY(90)}
        stroke="#d1fae5" strokeWidth="1" strokeDasharray="4 3"
      />
      <text x={VW - PAD.r + 2} y={toY(90) + 3.5} fontSize="7.5" fill="#6ee7b7" textAnchor="start">90%</text>

      {/* Y-axis ticks: 0, 50, 100 */}
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <text x={PAD.l - 4} y={toY(v) + 3.5} fontSize="8" fill="#9ca3af" textAnchor="end">{v}%</text>
          <line x1={PAD.l} y1={toY(v)} x2={VW - PAD.r} y2={toY(v)} stroke="#f3f4f6" strokeWidth="0.8" />
        </g>
      ))}

      {/* Response time bars (secondary, right-aligned, muted) */}
      {rtData.map((d, i) => {
        if (d.value === null) return null
        const bw = Math.max(2, PW / data.length - 4)
        const bh = Math.min(d.value / maxRt, 1) * PH
        return (
          <rect
            key={i}
            x={(xOf(i) - bw / 2).toFixed(1)}
            y={(PAD.t + PH - bh).toFixed(1)}
            width={bw.toFixed(1)}
            height={bh.toFixed(1)}
            rx="1.5"
            fill="#e0f2fe"
            opacity="0.7"
          />
        )
      })}

      {/* Precision line segments */}
      {precSegments.map((s, si) => (
        <path key={si} d={makeLine(s)} fill="none" stroke="#008080" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" />
      ))}

      {/* Precision dots */}
      {data.map((d, i) =>
        d.value !== null ? (
          <circle key={i} cx={xOf(i).toFixed(1)} cy={toY(d.value).toFixed(1)}
            r="3" fill="white" stroke="#008080" strokeWidth="1.5" />
        ) : null
      )}

      {/* X labels */}
      {data.map((d, i) =>
        showLabel(i) ? (
          <text key={i} x={xOf(i).toFixed(1)} y={VH - 4} fontSize="8.5" fill="#9ca3af" textAnchor="middle">
            {d.label}
          </text>
        ) : null
      )}
    </svg>
  )
}

// ── Main panel ────────────────────────────────────────────────────────────────

interface Props {
  data: PerformanceData
}

export const DetectionMetricsPanel = ({ data }: Props) => {
  const rtLabel = data.avgResponseMin != null
    ? data.avgResponseMin < 1
      ? `${Math.round(data.avgResponseMin * 60)}s`
      : `${data.avgResponseMin.toFixed(1)}m`
    : null

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 card-enter anim-delay-1">

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Detection Performance Metrics</h3>
          <p className="text-[10px] text-gray-400 mt-0.5">
            Computed from human-reviewed events ·{' '}
            <span className="font-medium text-gray-500">
              {data.truePositives} TP · {data.falsePositives} FP · {data.pending} pending
            </span>
          </p>
        </div>
        <span className="text-[9px] text-gray-400 bg-gray-50 px-2 py-1 rounded-lg border border-gray-100">
          Recall & accuracy are estimates — exact values require a labeled test set
        </span>
      </div>

      {/* 5 metric cards */}
      <div className="grid grid-cols-5 gap-3 mb-4">
        <MetricCard
          label="Precision"
          value={data.precision}
          prevValue={data.prevPrecision}
          description="TP / (TP + FP) — of reviewed detections, the fraction confirmed as real accidents. The primary detection quality metric."
          accentColor="#008080"
        />
        <MetricCard
          label="F1 Score (est.)"
          value={data.f1Score}
          prevValue={data.prevF1Score}
          description="2 · Precision · Recall / (Precision + Recall) — harmonic mean of precision and estimated recall. Penalises large gaps between the two. Labelled estimate because recall uses a proxy."
          accentColor="#3b82f6"
        />
        <MetricCard
          label="Recall (est.)"
          value={data.recallEst}
          prevValue={data.prevRecallEst}
          description="TP / (TP + FP + pending) — confirmed events as a fraction of all detections. Serves as an upper-bound recall proxy; true recall requires knowing missed accidents (FN)."
          accentColor="#8b5cf6"
        />
        <MetricCard
          label="False Alarm Rate"
          value={data.falseAlarmRate}
          prevValue={data.prevFalseAlarmRate}
          description="FP / (TP + FP) — fraction of reviewed detections that were false alarms. Equals 1 − Precision. Also known as False Discovery Rate (FDR). True FPR requires TN counts."
          accentColor="#f97316"
          lowerIsBetter
        />
        <div
          className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex flex-col"
          style={{ borderTop: '3px solid #22c55e' }}
        >
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em] mb-2">
            Avg Response Time
          </span>
          <span className="text-[2rem] font-bold leading-none text-gray-900 tabular-nums">
            {rtLabel ?? '—'}
          </span>
          <p className="text-[9px] text-gray-400 mt-auto pt-2 leading-relaxed">
            Average time from AI detection to human review decision
          </p>
        </div>
      </div>

      {/* Precision + response-time trend chart */}
      <div>
        <div className="flex items-center gap-4 mb-1.5">
          <span className="text-[10px] font-semibold text-gray-500">Precision over time</span>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-[#008080] rounded-full" />
            <span className="text-[9px] text-gray-400">Precision %</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-2 rounded bg-[#e0f2fe]" />
            <span className="text-[9px] text-gray-400">Avg review time (scaled)</span>
          </div>
        </div>
        <PrecisionTrend data={data.precisionTrend} rtData={data.responseTimeTrend} />
      </div>
    </div>
  )
}

export default DetectionMetricsPanel
