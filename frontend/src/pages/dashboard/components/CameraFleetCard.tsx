interface CameraFleetCardProps {
  online:    number
  offline:   number
  className?: string
}

export const CameraFleetCard = ({ online, offline, className = '' }: CameraFleetCardProps) => {
  const total  = online + offline
  const uptime = total > 0 ? Math.round((online / total) * 100) : 100

  return (
    <div className={`bg-white rounded-xl border border-gray-100 px-4 py-3.5 flex flex-col
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>

      {/* Label + uptime */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          Camera Fleet
        </span>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
          uptime === 100 ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50'
        }`}>
          {uptime}% uptime
        </span>
      </div>

      {/* Primary metric */}
      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-[2.25rem] font-bold leading-none text-gray-900 tabular-nums">
          {online}
          <span className="text-2xl text-gray-300 font-semibold">/{total}</span>
        </span>
        <span className="text-xs text-gray-400">online</span>
      </div>

      {/* Camera dot grid — each dot = 1 camera */}
      <div className="grid grid-cols-6 gap-1.5 mb-2">
        {Array.from({ length: total }).map((_, i) => (
          <div
            key={i}
            title={i < online ? `CCTV${String(i + 1).padStart(2, '0')} · Online` : `CCTV${String(i + 1).padStart(2, '0')} · Offline`}
            className={`h-2.5 rounded-sm transition-colors ${
              i < online ? 'bg-emerald-400' : 'bg-red-400'
            }`}
          />
        ))}
      </div>

      {/* Footer */}
      <p className="text-[10px] text-gray-400 mt-auto">
        <span className="text-red-500 font-medium">{offline} offline</span>
        {' · '}{total} cameras total
      </p>
    </div>
  )
}

export default CameraFleetCard
