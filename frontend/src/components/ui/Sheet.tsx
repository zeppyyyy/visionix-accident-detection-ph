// frontend/src/components/ui/Sheet.tsx
import { useEffect } from 'react'
import type { ReactNode } from 'react'

interface SheetProps {
  open:    boolean
  onClose: () => void
  children: ReactNode
}

export const Sheet = ({ open, onClose, children }: SheetProps) => {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl sm:mb-0 mb-0 bg-[#111] rounded-t-2xl sm:rounded-2xl
          shadow-2xl overflow-hidden max-h-[90vh] flex flex-col card-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle — visual affordance only, no touch-drag gesture (click backdrop or Escape to close) */}
        <div className="sm:hidden flex justify-center pt-2 pb-1 shrink-0">
          <div className="w-9 h-1 rounded-full bg-white/30" />
        </div>
        <div className="overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  )
}

export default Sheet
