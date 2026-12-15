import { ExpandMoreRounded } from '@mui/icons-material'
import {
  MONTH_NAMES, PERIOD_OPTIONS, defaultPeriod, type PeriodKind, type PeriodState,
} from '../lib/period'
import type { ClipOrder } from '../hooks/useClipsData'

const FIELD =
  'h-9 w-full appearance-none rounded-xl bg-gray-200/60 pl-3 pr-8 text-sm text-gray-900 transition ' +
  'focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008080]/50'

const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR - i)

const ORDER_OPTIONS: { value: ClipOrder; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
]

interface SelectProps {
  label:    string
  value:    string
  onChange: (v: string) => void
  children: React.ReactNode
  className?: string
}

const Select = ({ label, value, onChange, children, className = '' }: SelectProps) => (
  <div className={`relative ${className}`}>
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={FIELD}
    >
      {children}
    </select>
    <ExpandMoreRounded
      style={{ fontSize: 18 }}
      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
    />
  </div>
)

const DateField = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <label className="flex items-center gap-2 text-xs font-medium text-gray-500">
    {label}
    <input
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-xl bg-gray-200/60 px-3 text-sm text-gray-900 transition
        focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008080]/50"
    />
  </label>
)

interface ClipsFilterBarProps {
  period:         PeriodState
  onPeriodChange: (p: PeriodState) => void
  order:          ClipOrder
  onOrderChange:  (o: ClipOrder) => void
}

export const ClipsFilterBar = ({ period, onPeriodChange, order, onOrderChange }: ClipsFilterBarProps) => {
  const set = (patch: Partial<PeriodState>) => onPeriodChange({ ...period, ...patch })

  const changeKind = (kind: PeriodKind) => {
    // Picking a preset starts from a clean slate; keep the year the user last chose.
    onPeriodChange({ ...defaultPeriod(new Date()), year: period.year, kind })
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
      <Select
        label="Date range"
        value={period.kind}
        onChange={(v) => changeKind(v as PeriodKind)}
        className="w-40"
      >
        {PERIOD_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>

      {period.kind === 'monthYear' && (
        <>
          <Select
            label="Year"
            value={String(period.year)}
            onChange={(v) => set({ year: Number(v) })}
            className="w-28"
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
          <Select
            label="Month"
            value={period.month === null ? '' : String(period.month)}
            onChange={(v) => set({ month: v === '' ? null : Number(v) })}
            className="w-36"
          >
            <option value="">All months</option>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </Select>
        </>
      )}

      {period.kind === 'custom' && (
        <>
          <DateField label="From" value={period.from} onChange={(v) => set({ from: v })} />
          <DateField label="To"   value={period.to}   onChange={(v) => set({ to: v })} />
        </>
      )}

      <Select
        label="Sort order"
        value={order}
        onChange={(v) => onOrderChange(v as ClipOrder)}
        className="w-36 sm:ml-auto"
      >
        {ORDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    </div>
  )
}

export default ClipsFilterBar
