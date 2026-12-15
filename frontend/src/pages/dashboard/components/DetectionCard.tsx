interface DetectionCardProps {
  accuracy:          string
  events:            number
  falsePositiveRate: number
  accuracyTrend:     (number | null)[]
  detectionsByDay:   number[]
  className?:        string
}

export const DetectionCard = ({
  accuracy,
  events,
  falsePositiveRate,
  accuracyTrend,
  detectionsByDay,
  className = '',
}: DetectionCardProps) => {
  const known   = accuracyTrend.flatMap((v) => (v == null ? [] : [v]))
  const delta   = known.length > 1 ? (known[known.length - 1] - known[0]).toFixed(1) : null
  const deltaGood = delta !== null && parseFloat(delta) >= 0

  return (
    <div className={`bg-white rounded-xl border border-gray-100 px-4 py-3.5 flex flex-col
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>

      {/* Label + badge */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          AI Detection
        </span>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-[#008080] bg-[#008080]/8 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
          <span className="w-1 h-1 rounded-full bg-[#008080]" />
          Model active
        </span>
      </div>

      {/* Primary metric + delta */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-2.5">
        <span className="text-[2.25rem] font-bold leading-none text-gray-900 tabular-nums">{accuracy}</span>
        <span className="text-xs text-gray-400">precision</span>
        {delta !== null && (
          <span className={`ml-auto whitespace-nowrap text-[10px] font-semibold ${deltaGood ? 'text-emerald-700' : 'text-red-500'}`}>
            {deltaGood ? '↑' : '↓'} {deltaGood ? '+' : ''}{delta}%
          </span>
        )}
      </div>

      {/* 7-day accuracy sparkline */}
      <div className="mb-2.5 -mx-0.5">
        <div className="flex h-24 items-end gap-2">
          {detectionsByDay.map((count, i) => {
            const max   = Math.max(...detectionsByDay, 1)
            const isToday = i === detectionsByDay.length - 1
            const day   = new Date(Date.now() - (detectionsByDay.length - 1 - i) * 86_400_000)
            const label = isToday ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short' })
            return (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span className={`text-[10px] font-semibold tabular-nums ${isToday ? 'text-[#008080]' : 'text-transparent'}`}>
                  {count}
                </span>
                <div className="flex h-16 w-full items-end">
                  <div
                    className={`w-full rounded-md ${isToday ? 'bg-[#008080]' : 'bg-[#008080]/25'}`}
                    style={{ height: `${Math.max((count / max) * 64, count > 0 ? 4 : 2)}px` }}
                  />
                </div>
                <span className={`text-[10px] ${isToday ? 'font-semibold text-gray-700' : 'text-gray-400'}`}>{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-3 mt-auto">
        <div>
          <p className="text-xs font-semibold text-gray-700 tabular-nums">{events.toLocaleString()}</p>
          <p className="text-[9px] text-gray-400">events</p>
        </div>
        <div className="w-px h-6 bg-gray-100 shrink-0" />
        <div>
          <p className="text-xs font-semibold text-gray-700 tabular-nums">{falsePositiveRate}%</p>
          <p className="text-[9px] text-gray-400">false alarm rate</p>
        </div>
      </div>
    </div>
  )
}

export default DetectionCard
