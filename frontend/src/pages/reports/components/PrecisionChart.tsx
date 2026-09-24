// frontend/src/pages/reports/components/PrecisionChart.tsx
import type { PerfPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { smoothPath, lineSegments, evenLabelIndexes } from '../lib/chartMath'

const VW  = 640
const VH  = 220
const PAD = { l: 40, r: 44, t: 16, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

const REFERENCE = 90

interface Props {
  data:       PerfPoint[]
  className?: string
}

export const PrecisionChart = ({ data, className = '' }: Props) => {
  const xOf = (i: number) => BOX.x + (data.length > 1 ? (i / (data.length - 1)) * BOX.w : BOX.w / 2)
  const yOf = (v: number) => BOX.y + BOX.h - (v / 100) * BOX.h
  const hover = useChartHover(data.map((_, i) => xOf(i)), VW)
  const valid = data.filter((d) => d.value !== null).length

  if (data.length < 2 || valid < 2) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Precision over time" subtitle="Share of reviewed detections confirmed as real" />
        <EmptyChart message="Not enough reviewed events to plot a trend" />
      </ReportCard>
    )
  }

  const segs = lineSegments(data.map((d) => d.value), (v, i) => ({ x: xOf(i), y: yOf(v) }))
  const i    = hover.index
  const cur  = i !== null ? data[i] : null

  return (
    <ReportCard className={className}>
      <CardTitle title="Precision over time" subtitle="Share of reviewed detections confirmed as real" />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label="Precision over time, percent of reviewed detections confirmed"
          tabIndex={0}
          {...hover.handlers}
        >
          {[0, 50, 100].map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}%</text>
            </g>
          ))}

          <line x1={BOX.x} y1={yOf(REFERENCE)} x2={BOX.x + BOX.w} y2={yOf(REFERENCE)}
            stroke={PALETTE.prev} strokeWidth="1.5" strokeDasharray="5 4" />
          <text x={BOX.x + BOX.w + 6} y={yOf(REFERENCE) + 4} fontSize="11" fill={PALETTE.label}>{REFERENCE}%</text>

          {segs.map((s, si) => s.length > 1 && (
            <path key={si} d={smoothPath(s)} fill="none" stroke={PALETTE.accent} strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round" />
          ))}

          {data.map((d, idx) => d.value !== null && (
            <circle key={idx} cx={xOf(idx)} cy={yOf(d.value)} r={idx === i ? 5 : 3.5}
              fill={idx === i ? PALETTE.accent : '#fff'} stroke={PALETTE.accent} strokeWidth="2" />
          ))}

          {evenLabelIndexes(data.length).map((idx) => (
            <text key={idx} x={xOf(idx)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}

          {i !== null && (
            <line x1={xOf(i)} y1={BOX.y} x2={xOf(i)} y2={BOX.y + BOX.h} stroke={PALETTE.axis} strokeWidth="1" />
          )}
        </svg>

        {i !== null && cur && (
          <ChartTooltip
            x={(xOf(i) / VW) * 100}
            y={((cur.value !== null ? yOf(cur.value) : BOX.y + BOX.h / 2) / VH) * 100}
          >
            <div className="font-semibold">{cur.label}</div>
            <div>{cur.value !== null ? `${cur.value.toFixed(1)}% precision` : 'No reviews'}</div>
          </ChartTooltip>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-400">Dashed line marks {REFERENCE}% as a reference.</p>
    </ReportCard>
  )
}

export default PrecisionChart
