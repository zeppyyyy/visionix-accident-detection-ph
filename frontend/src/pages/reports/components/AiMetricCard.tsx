// frontend/src/pages/reports/components/AiMetricCard.tsx
import { ReportCard } from './ReportCard'
import { ChangeBadge } from './ChangeBadge'
import { InfoTip } from '../../../components/ui/InfoTip'

interface Props {
  label:          string
  /** already formatted, e.g. "92.5%"; null shows an em dash */
  valueText:      string | null
  /** current − previous (percentage points); null when no real previous value */
  delta:          number | null
  lowerIsBetter?: boolean
  /** show the small "estimate" tag */
  estimate?:      boolean
  /** popover text: what the number means and its caveats */
  info:           string
  className?:     string
}

export const AiMetricCard = ({
  label, valueText, delta, lowerIsBetter = false, estimate = false, info, className = '',
}: Props) => (
  <ReportCard className={`gap-3 ${className}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{label}</span>
        {estimate && (
          <span className="rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
            estimate
          </span>
        )}
      </div>
      <InfoTip label={`About ${label}`}>{info}</InfoTip>
    </div>
    <span className="text-4xl font-semibold leading-none tracking-tight text-gray-900 tabular-nums">
      {valueText ?? '—'}
    </span>
    <div className="mt-auto min-h-[1.5rem]">
      <ChangeBadge delta={delta} lowerIsBetter={lowerIsBetter} digits={1} unit="%" />
    </div>
  </ReportCard>
)

export default AiMetricCard
