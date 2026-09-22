import type { ReactNode } from 'react'

interface MetricCardProps {
  title:      string
  value:      ReactNode
  trend?:     { value: string; label: string; positive: boolean }
  className?: string
}

export const MetricCard = ({ title, value, trend, className = '' }: MetricCardProps) => (
  <div className={`bg-white rounded-xl border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] px-4 py-3.5 flex flex-col justify-between min-h-0 ${className}`}>
    <span className="text-xs font-semibold text-gray-400 uppercase tracking-[0.05em]">{title}</span>
    <span className="text-3xl font-bold text-gray-900 leading-none my-2">{value}</span>
    {trend ? (
      <div className="flex items-center gap-1.5">
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
          trend.positive ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'
        }`}>
          {trend.value}
        </span>
        {trend.label && <span className="text-[10px] text-gray-400 truncate">{trend.label}</span>}
      </div>
    ) : (
      <div className="h-4" />
    )}
  </div>
)

export default MetricCard
