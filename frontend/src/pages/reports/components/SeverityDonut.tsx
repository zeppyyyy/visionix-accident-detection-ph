import { Card } from '../../../components/ui/Card'

const R   = 54
const CX  = 80
const CY  = 80
const SW  = 14
const C   = 2 * Math.PI * R
const GAP = 20

const SEGMENTS = [
  { key: 'critical' as const, label: 'Critical', color: '#ef4444', bg: 'bg-red-500',     goodUp: false },
  { key: 'warning'  as const, label: 'Warning',  color: '#f59e0b', bg: 'bg-amber-500',   goodUp: false },
  { key: 'resolved' as const, label: 'Resolved', color: '#008080', bg: 'bg-[#008080]',   goodUp: true  },
]

interface SeverityDonutProps {
  data:     { critical: number; warning: number; resolved: number }
  prevData: { critical: number; warning: number; resolved: number }
}

export const SeverityDonut = ({ data, prevData }: SeverityDonutProps) => {
  const total = data.critical + data.warning + data.resolved

  const lens = SEGMENTS.map((s) =>
    total > 0 ? (data[s.key] / total) * (C - GAP * SEGMENTS.length) : 0
  )

  const segs = SEGMENTS.map((s, i) => ({
    ...s,
    len:   lens[i],
    start: lens.slice(0, i).reduce((sum, l) => sum + l + GAP, 0),
    pct:   total > 0 ? Math.round((data[s.key] / total) * 100) : 0,
    delta: data[s.key] - prevData[s.key],
  }))

  return (
    <Card padded={false} className="p-3 flex flex-col card-enter anim-delay-2">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-800">By Severity</h3>
        <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full">
          {total} total
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Donut */}
        <svg
          viewBox="0 0 160 160"
          width="132"
          height="132"
          className="shrink-0"
          aria-label="Severity breakdown"
        >
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#f3f4f6" strokeWidth={SW} />
          {total > 0 && segs.map((s) => (
            <circle
              key={s.key}
              cx={CX} cy={CY} r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={SW}
              strokeLinecap="round"
              transform={`rotate(-90 ${CX} ${CY})`}
              strokeDasharray={`${s.len.toFixed(2)} ${C.toFixed(2)}`}
              strokeDashoffset={(-s.start).toFixed(2)}
              className="donut-seg"
            />
          ))}
          <text x={CX} y={CY - 6}  textAnchor="middle" fontSize="20" fontWeight="700" fill="#111827">{total}</text>
          <text x={CX} y={CY + 10} textAnchor="middle" fontSize="9"  fill="#9ca3af">incidents</text>
        </svg>

        {/* Legend with period deltas */}
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          {segs.map((s) => {
            const deltaGood = s.goodUp ? s.delta >= 0 : s.delta <= 0
            return (
              <div key={s.key}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${s.bg}`} />
                    <span className="text-xs text-gray-600">{s.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-gray-800 tabular-nums">{data[s.key]}</span>
                    {s.delta !== 0 && (
                      <span className={`text-[9px] font-semibold tabular-nums ${
                        deltaGood ? 'text-emerald-600' : 'text-red-500'
                      }`}>
                        {s.delta > 0 ? `+${s.delta}` : s.delta}
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
                  <svg viewBox="0 0 100 4" preserveAspectRatio="none" width="100%" height="4" aria-hidden="true">
                    <rect x={0} y={0} width={s.pct} height={4} rx={2} fill={s.color} />
                  </svg>
                </div>
              </div>
            )
          })}
          <p className="text-[9px] text-gray-400 mt-0.5">vs. previous period</p>
        </div>
      </div>
    </Card>
  )
}

export default SeverityDonut
