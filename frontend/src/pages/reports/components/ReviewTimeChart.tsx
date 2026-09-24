// frontend/src/pages/reports/components/ReviewTimeChart.tsx
import type { PerfPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { niceTicks, evenLabelIndexes } from '../lib/chartMath'
import { formatMinutes } from '../lib/format'

const VW  = 640
const VH  = 220
const PAD = { l: 40, r: 16, t: 16, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

interface Props {
  data:       PerfPoint[]
  className?: string
}

export const ReviewTimeChart = ({ data, className = '' }: Props) => {
  const n     = data.length
  const slot  = n > 0 ? BOX.w / n : BOX.w
  const barW  = Math.min(Math.max(slot * 0.6, 4), 28)
  const xMid  = (i: number) => BOX.x + slot * i + slot / 2
  const hover = useChartHover(data.map((_, i) => xMid(i)), VW)

  const validVals = data.filter((d) => d.value !== null).map((d) => d.value as number)
  if (validVals.length === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Average review time" subtitle="From AI detection to a human decision" />
        <EmptyChart message="No reviewed incidents in this period" />
      </ReportCard>
    )
  }

  const maxMin     = Math.max(...validVals)
  const useSeconds = maxMin < 1
  const conv       = (v: number) => (useSeconds ? v * 60 : v)
  const unit       = useSeconds ? 's' : 'm'
  const ticks      = niceTicks(conv(maxMin))
  const yMax       = ticks[ticks.length - 1]
  const yOf        = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h
  const i          = hover.index
  const cur        = i !== null ? data[i] : null

  return (
    <ReportCard className={className}>
      <CardTitle title="Average review time" subtitle="From AI detection to a human decision" />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label="Average review time per period"
          tabIndex={0}
          {...hover.handlers}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">
                {t}{unit}
              </text>
            </g>
          ))}

          {data.map((d, idx) => {
            if (d.value === null) return null
            const h = Math.max((conv(d.value) / yMax) * BOX.h, 2)
            return (
              <rect
                key={idx}
                x={xMid(idx) - barW / 2}
                y={BOX.y + BOX.h - h}
                width={barW}
                height={h}
                rx="3"
                fill={PALETTE.accent}
                opacity={i === null || i === idx || data[i]?.value == null ? 0.9 : 0.35}
              />
            )
          })}

          {evenLabelIndexes(n).map((idx) => (
            <text key={idx} x={xMid(idx)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}
        </svg>

        {i !== null && cur && (
          <ChartTooltip
            x={(xMid(i) / VW) * 100}
            y={((cur.value !== null ? yOf(conv(cur.value)) : BOX.y + BOX.h / 2) / VH) * 100}
          >
            <div className="font-semibold">{cur.label}</div>
            <div>{cur.value !== null ? formatMinutes(cur.value) : 'No reviews'}</div>
          </ChartTooltip>
        )}
      </div>
    </ReportCard>
  )
}

export default ReviewTimeChart
