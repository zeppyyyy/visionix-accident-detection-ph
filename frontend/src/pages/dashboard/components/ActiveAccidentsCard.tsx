const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface ActiveAccidentsCardProps {
  count:              number
  incidentsByDay:     number[]
  lastIncidentDaysAgo: number
  className?:         string
}

export const ActiveAccidentsCard = ({
  count,
  incidentsByDay,
  lastIncidentDaysAgo,
  className = '',
}: ActiveAccidentsCardProps) => {
  const active    = count > 0
  const totalWeek = incidentsByDay.reduce((a, b) => a + b, 0)

  return (
    <div className={`bg-white rounded-xl border px-4 py-3.5 flex flex-col gap-0
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)]
      ${active ? 'border-red-200' : 'border-gray-100'} ${className}`}>

      {/* Label + status */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          Active Incidents
        </span>
        <span className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
          active ? 'text-red-600 bg-red-50' : 'text-emerald-700 bg-emerald-50'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'}`} />
          {active ? 'Responding' : 'All clear'}
        </span>
      </div>

      {/* Primary metric */}
      <div className="flex items-baseline gap-2 mb-3">
        <span className={`text-[2.25rem] font-bold leading-none tabular-nums ${active ? 'text-red-600' : 'text-gray-900'}`}>
          {count}
        </span>
        <span className="text-xs text-gray-400">active</span>
        {totalWeek > 0 && (
          <span className="ml-auto text-[10px] text-gray-400">{totalWeek} this week</span>
        )}
      </div>

      {/* 7-day dot timeline */}
      <div className="flex items-end gap-1.5 mb-2">
        {incidentsByDay.map((n, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div className={`w-full rounded-sm ${n > 0 ? 'bg-red-400 h-3' : 'bg-gray-100 h-1'}`} />
            <span className="text-[8px] text-gray-300 leading-none">{DAYS[i]}</span>
          </div>
        ))}
      </div>

      {/* Footer */}
      <p className="text-[10px] text-gray-400 mt-auto">
        Last incident{' '}
        <span className="text-gray-600 font-medium">
          {lastIncidentDaysAgo === 0 ? 'today' : `${lastIncidentDaysAgo}d ago`}
        </span>
      </p>
    </div>
  )
}

export default ActiveAccidentsCard
