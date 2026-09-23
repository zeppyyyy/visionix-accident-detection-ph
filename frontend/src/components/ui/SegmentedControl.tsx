interface SegmentedOption<T extends string> {
  value: T
  label: string
  badge?: number
}

interface SegmentedControlProps<T extends string> {
  options:   SegmentedOption<T>[]
  value:     T
  onChange:  (v: T) => void
  className?: string
  ariaLabel?: string
}

export function SegmentedControl<T extends string>({
  options, value, onChange, className = '', ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={`inline-flex max-w-full overflow-x-auto scrollbar-thin-minimal items-center bg-gray-100 rounded-xl p-1 gap-0.5 ${className}`}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={`relative shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold
            transition-all duration-150 ${
            value === opt.value
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {opt.label}
          {opt.badge !== undefined && opt.badge > 0 && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
              value === opt.value ? 'bg-[#008080] text-white' : 'bg-gray-300 text-gray-700'
            }`}>
              {opt.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export default SegmentedControl
