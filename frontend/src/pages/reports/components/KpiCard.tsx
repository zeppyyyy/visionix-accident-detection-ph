interface KpiCardProps {
  label:      string
  value:      string | number
  delta?:     { text: string; good: boolean }
  visual?:    React.ReactNode
  sub?:       string
  className?: string
}

export const KpiCard = ({ label, value, delta, visual, sub, className = '' }: KpiCardProps) => (
  <div className={`bg-white rounded-xl border border-gray-100 p-3 flex flex-col
    shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>

    <div className="flex items-center justify-between mb-1.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
        {label}
      </span>
      {delta && (
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
          delta.good ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'
        }`}>
          {delta.text}
        </span>
      )}
    </div>

    <div className="mb-2">
      <span className="text-[2rem] font-bold leading-none text-gray-900 tabular-nums">
        {value}
      </span>
    </div>

    {visual && <div className="mb-1.5">{visual}</div>}

    {sub && <p className="text-[10px] text-gray-400 mt-auto">{sub}</p>}
  </div>
)

export default KpiCard
