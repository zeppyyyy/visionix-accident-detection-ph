import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title:      string
  subtitle?:  string
  trailing?:  ReactNode
  className?: string
}

export const SectionHeader = ({ title, subtitle, trailing, className = '' }: SectionHeaderProps) => (
  <div className={`flex items-center justify-between gap-4 ${className}`}>
    <div className="min-w-0">
      <h2 className="text-xl font-bold text-gray-900 leading-tight truncate">{title}</h2>
      {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
    </div>
    {trailing && <div className="shrink-0">{trailing}</div>}
  </div>
)

export default SectionHeader
