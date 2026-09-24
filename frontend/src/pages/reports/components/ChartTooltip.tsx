// frontend/src/pages/reports/components/ChartTooltip.tsx
import type { ReactNode } from 'react'

/** Positioned by percentage inside a `relative` chart container (x, y = % of its width/height). */
export const ChartTooltip = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <div
    role="status"
    className="pointer-events-none absolute z-10 -mt-2 -translate-x-1/2 -translate-y-full whitespace-nowrap
      rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] leading-tight text-white shadow-lg"
    style={{ left: `${Math.min(92, Math.max(8, x))}%`, top: `${y}%` }}
  >
    {children}
  </div>
)
