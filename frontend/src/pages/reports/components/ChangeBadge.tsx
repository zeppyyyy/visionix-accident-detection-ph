// frontend/src/pages/reports/components/ChangeBadge.tsx
interface ChangeProps {
  /** current − previous; null hides the badge (no real previous value) */
  delta:         number | null
  lowerIsBetter?: boolean
  digits?:       number
  unit?:         string
}

/** Pill showing the change vs the previous period. Direction is an arrow AND colour, never colour alone. */
export const ChangeBadge = ({ delta, lowerIsBetter = false, digits = 0, unit = '' }: ChangeProps) => {
  if (delta === null) return null
  const shown = +delta.toFixed(digits)
  if (shown === 0) {
    return <span className="text-[11px] font-medium text-gray-400">No change vs previous</span>
  }
  const good = lowerIsBetter ? shown < 0 : shown > 0
  return (
    <span
      role="img"
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        good ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
      }`}
      aria-label={`${good ? 'Improved' : 'Worse'} by ${Math.abs(shown).toFixed(digits)}${unit} versus the previous period`}
    >
      <span aria-hidden="true">{shown > 0 ? '↑' : '↓'}</span>
      {Math.abs(shown).toFixed(digits)}{unit}
      <span className="font-medium opacity-80">vs previous</span>
    </span>
  )
}

/** Compact inline change for list rows: "↑2" / "↓1", colour by good/bad, nothing when unchanged/unknown. */
export const MiniDelta = ({ delta, lowerIsBetter = false }: { delta: number | null; lowerIsBetter?: boolean }) => {
  if (delta === null || delta === 0) return null
  const good = lowerIsBetter ? delta < 0 : delta > 0
  return (
    <span className={`text-[11px] font-semibold tabular-nums ${good ? 'text-emerald-600' : 'text-red-500'}`}>
      <span aria-hidden="true">{delta > 0 ? '↑' : '↓'}</span>
      {Math.abs(delta)}
      <span className="sr-only">{good ? ' better' : ' worse'} than previous period</span>
    </span>
  )
}
