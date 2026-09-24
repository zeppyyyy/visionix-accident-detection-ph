// frontend/src/pages/reports/components/IncidentTrendChart.tsx
import type { DayPoint } from '../data'
import { ReportCard, CardTitle, EmptyChart } from './ReportCard'
import { ChartTooltip } from './ChartTooltip'
import { useChartHover } from '../hooks/useChartHover'
import { PALETTE } from '../lib/palette'
import { smoothPath, scalePoints, niceTicks, evenLabelIndexes } from '../lib/chartMath'
import { plural } from '../lib/format'

const VW  = 640
const VH  = 240
const PAD = { l: 32, r: 16, t: 24, b: 28 }
const BOX = { x: PAD.l, y: PAD.t, w: VW - PAD.l - PAD.r, h: VH - PAD.t - PAD.b }

interface Props {
  data:       DayPoint[]
  prevData:   DayPoint[]
  className?: string
}

export const IncidentTrendChart = ({ data, prevData, className = '' }: Props) => {
  const values     = data.map((d) => d.value)
  const prevValues = prevData.slice(0, data.length).map((d) => d.value)
  const total      = values.reduce((s, v) => s + v, 0)
  const ticks      = niceTicks(Math.max(...values, ...prevValues, 0))
  const yMax       = ticks[ticks.length - 1]
  const pts        = scalePoints(values, BOX, yMax)
  const prevPts    = scalePoints(prevValues, BOX, yMax, values.length)
  const hover      = useChartHover(pts.map((p) => p.x), VW)

  if (data.length < 2 || total === 0) {
    return (
      <ReportCard className={className}>
        <CardTitle title="Incidents over time" />
        <EmptyChart message="No incidents in this period" />
      </ReportCard>
    )
  }

  const peakIdx = values.indexOf(Math.max(...values))
  const peak    = pts[peakIdx]
  const line    = smoothPath(pts)
  const baseY   = BOX.y + BOX.h
  const area    = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${baseY} L ${pts[0].x.toFixed(1)},${baseY} Z`
  const i       = hover.index
  const yOf     = (t: number) => BOX.y + BOX.h - (t / yMax) * BOX.h

  return (
    <ReportCard className={className}>
      <CardTitle
        title="Incidents over time"
        subtitle={`Peak: ${plural(values[peakIdx], 'incident')} · ${data[peakIdx].label}`}
        trailing={
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ backgroundColor: PALETTE.accent }} />
              This period
            </span>
            {prevValues.length > 0 && (
              <span className="flex items-center gap-1.5">
                <svg width="16" height="4" aria-hidden="true">
                  <line x1="0" y1="2" x2="16" y2="2" stroke={PALETTE.prev} strokeWidth="2" strokeDasharray="4 3" />
                </svg>
                Previous
              </span>
            )}
          </div>
        }
      />

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="block h-auto w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#008080]/40"
          role="img"
          aria-label={`Incidents per day: ${total} in total, peak ${values[peakIdx]} on ${data[peakIdx].label}`}
          tabIndex={0}
          {...hover.handlers}
        >
          <defs>
            <linearGradient id="incidentFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor={PALETTE.accent} stopOpacity="0.14" />
              <stop offset="100%" stopColor={PALETTE.accent} stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={BOX.x} y1={yOf(t)} x2={BOX.x + BOX.w} y2={yOf(t)}
                stroke={t === 0 ? PALETTE.axis : PALETTE.grid} strokeWidth="1" />
              <text x={BOX.x - 8} y={yOf(t) + 4} fontSize="11" fill={PALETTE.label} textAnchor="end">{t}</text>
            </g>
          ))}

          {prevPts.length > 1 && (
            <path d={smoothPath(prevPts)} fill="none" stroke={PALETTE.prev} strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 4" />
          )}

          <g key={`${values.length}-${total}`}>
            <path d={area} fill="url(#incidentFill)" className="trend-area" />
            <path d={line} fill="none" stroke={PALETTE.accent} strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="trend-line" />
          </g>

          <circle cx={peak.x} cy={peak.y} r="4.5" fill="#fff" stroke={PALETTE.accent} strokeWidth="2" />
          <text x={peak.x} y={peak.y - 10} fontSize="11" fontWeight="600" fill={PALETTE.accent} textAnchor="middle">
            {values[peakIdx]}
          </text>

          {evenLabelIndexes(data.length).map((idx) => (
            <text key={idx} x={pts[idx].x} y={VH - 8} fontSize="11" fill={PALETTE.label} textAnchor="middle">
              {data[idx].label}
            </text>
          ))}

          {i !== null && (
            <g>
              <line x1={pts[i].x} y1={BOX.y} x2={pts[i].x} y2={baseY} stroke={PALETTE.axis} strokeWidth="1" />
              {prevPts[i] && <circle cx={prevPts[i].x} cy={prevPts[i].y} r="3.5" fill={PALETTE.prev} />}
              <circle cx={pts[i].x} cy={pts[i].y} r="5" fill={PALETTE.accent} stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>

        {i !== null && (
          <ChartTooltip x={(pts[i].x / VW) * 100} y={(pts[i].y / VH) * 100}>
            <div className="font-semibold">{data[i].label}</div>
            <div>
              {plural(values[i], 'incident')}
              {prevValues[i] !== undefined && (
                <span className="text-gray-400"> · previous {prevValues[i]}</span>
              )}
            </div>
          </ChartTooltip>
        )}
      </div>
    </ReportCard>
  )
}

export default IncidentTrendChart
