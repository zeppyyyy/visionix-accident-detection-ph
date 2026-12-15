const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const VW = 140, VH = 28, BAR_W = 14
const GAP = (VW - 7 * BAR_W) / 6

interface ResolvedCasesCardProps {
  count:           number
  resolvedByDay:   number[]
  avgResolutionHrs: number
  className?:      string
}

export const ResolvedCasesCard = ({
  count,
  resolvedByDay,
  avgResolutionHrs,
  className = '',
}: ResolvedCasesCardProps) => {
  const max   = Math.max(...resolvedByDay, 1)
  const total = resolvedByDay.reduce((a, b) => a + b, 0)

  return (
    <div className={`bg-white rounded-xl border border-gray-100 px-4 py-3.5 flex flex-col
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>

      {/* Label + badge */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          Resolved Cases
        </span>
        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
          {count > 0 ? `↑ ${count} this month` : 'None this month'}
        </span>
      </div>

      {/* Primary metric */}
      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-[2.25rem] font-bold leading-none text-gray-900 tabular-nums">{count}</span>
        <span className="text-xs text-gray-400">this month</span>
        <span className="ml-auto text-[10px] text-gray-400">{total} this week</span>
      </div>

      {/* 7-day bar chart */}
      <div className="mb-2">
        <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="Resolved cases per day">
          {resolvedByDay.map((v, i) => {
            const h = v > 0 ? Math.max((v / max) * (VH - 4), 7) : 3
            const x = i * (BAR_W + GAP)
            const y = VH - h
            const isToday = i === 6
            return (
              <rect
                key={i}
                x={x} y={y}
                width={BAR_W} height={h}
                rx={2}
                fill={isToday ? '#008080' : v > 0 ? '#D1D5DB' : '#F3F4F6'}
              />
            )
          })}
        </svg>
        <div className="flex mt-1">
          {DAYS.map((d, i) => (
            <span key={i} className="flex-1 text-center text-[8px] text-gray-300 leading-none">{d}</span>
          ))}
        </div>
      </div>

      {/* Footer */}
      <p className="text-[10px] text-gray-400 mt-auto">
        Avg resolution{' '}
        <span className="text-gray-600 font-medium">{avgResolutionHrs} hrs</span>
      </p>
    </div>
  )
}

export default ResolvedCasesCard
