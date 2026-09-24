import type { DistPoint } from '../../../api/reports'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { PALETTE } from '../lib/palette'
import { bucketLowerBound, niceTicks } from '../lib/chartMath'
import { plural } from '../lib/format'

const VW  = 320
const VH  = 220
const PAD = { l: 28, r: 8, t: 30, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

/** Reviews slower than this are drawn amber. It is a product assumption, shown as a labelled marker. */
const TARGET_MIN = 10

interface Props {
  data:       DistPoint[]
  className?: string
}

export const ResponseTimes = ({ data, className = '' }: Props) => {
  const total = data.reduce((s, d) => s + d.count, 0)

  if (total === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Time to review" subtitle="From AI detection to a human decision" />
        <EmptyChart message="No reviewed incidents in this period" />
      </ReportCard>
    )
  }

  const ticks  = niceTicks(Math.max(...data.map((d) => d.count), 1))
  const yMax   = ticks[ticks.length - 1]
  const yOf    = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h
  const slot   = BOX.w / data.length
  const barW   = Math.min(slot * 0.6, 40)
  const xMid   = (i: number) => BOX.x + slot * i + slot / 2
  const targetIdx = data.findIndex((d) => bucketLowerBound(d.label) >= TARGET_MIN)
  const late   = data.filter((d) => bucketLowerBound(d.label) >= TARGET_MIN).reduce((s, d) => s + d.count, 0)

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Time to review"
        subtitle={`${plural(total, 'incident')} · ${Math.round((late / total) * 100)}% took ${TARGET_MIN}+ min`}
      />

      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Incidents by time to review: ${data.map((d) => `${d.label} ${d.count}`).join(', ')}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
              stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
            <text x={BOX.x - 6} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}</text>
          </g>
        ))}

        {data.map((d, i) => {
          const h    = d.count > 0 ? Math.max((d.count / yMax) * BOX.h, 3) : 0
          const over = bucketLowerBound(d.label) >= TARGET_MIN
          return (
            <g key={d.label}>
              {d.count > 0 && (
                <rect x={xMid(i) - barW / 2} y={BOX.y + BOX.h - h} width={barW} height={h} rx="3"
                  fill={over ? PALETTE.warn : PALETTE.accent} />
              )}
              <text x={xMid(i)} y={BOX.y + BOX.h - h - 6} fontSize="12" fontWeight="600" fill={PALETTE.ink}
                textAnchor="middle">
                {d.count}
              </text>
              <text x={xMid(i)} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">{d.label}</text>
            </g>
          )
        })}

        {targetIdx > 0 && (
          <g>
            <line x1={BOX.x + slot * targetIdx} y1={BOX.y - 6} x2={BOX.x + slot * targetIdx} y2={BOX.y + BOX.h}
              stroke={PALETTE.label} strokeWidth="1.5" strokeDasharray="4 3" />
            <text x={BOX.x + slot * targetIdx + 4} y={BOX.y - 10} fontSize="11" fill={PALETTE.label}>
              {TARGET_MIN} min target
            </text>
          </g>
        )}
      </svg>
    </ReportCard>
  )
}

export default ResponseTimes
