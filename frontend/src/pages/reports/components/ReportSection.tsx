// frontend/src/pages/reports/components/ReportSection.tsx
import type { ReactNode } from 'react'

export const ReportSection = ({
  title, subtitle, children,
}: { title: string; subtitle: string; children: ReactNode }) => (
  <section aria-label={title}>
    <div className="mb-3 px-1">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{title}</h2>
      <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>
    </div>
    {children}
  </section>
)
