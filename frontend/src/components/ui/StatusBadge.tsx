// frontend/src/components/ui/StatusBadge.tsx
import { STATUS_LABEL } from '../detection/AccidentDisplay'

interface StatusBadgeProps {
  status:     string
  className?: string
}

export const StatusBadge = ({ status, className = '' }: StatusBadgeProps) => {
  const sty = STATUS_LABEL[status] ?? STATUS_LABEL.pending
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${sty.cls} ${className}`}>
      {sty.label}
    </span>
  )
}

export default StatusBadge
