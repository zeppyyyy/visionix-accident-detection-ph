// frontend/src/pages/reports/components/ReportCard.tsx
import type { ReactNode } from 'react'
import { Card } from '../../../components/ui/Card'

/** Every report card: 20px padding, fills its grid cell (h-full) so a row's cards are equal height. */
export const ReportCard = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <Card padded={false} className={`p-5 h-full flex flex-col print-avoid-break card-enter ![animation-fill-mode:backwards] ${className}`}>
    {children}
  </Card>
)

export const CardTitle = ({
  title, subtitle, trailing,
}: { title: string; subtitle?: string; trailing?: ReactNode }) => (
  <div className="mb-4 flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
    {trailing && <div className="shrink-0">{trailing}</div>}
  </div>
)

export const EmptyChart = ({ message }: { message: string }) => (
  <div className="flex min-h-[8rem] flex-1 items-center justify-center px-4 text-center text-sm text-gray-400">
    {message}
  </div>
)
