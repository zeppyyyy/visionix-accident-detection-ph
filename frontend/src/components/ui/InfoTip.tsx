// frontend/src/components/ui/InfoTip.tsx
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { InfoOutlined } from '@mui/icons-material'

interface InfoTipProps {
  /** accessible name of the trigger button, e.g. "About precision" */
  label:    string
  children: ReactNode
}

/** Small "i" button that toggles a popover on click/tap/Enter. Escape or an outside press closes it. */
export const InfoTip = ({ label, children }: InfoTipProps) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const id  = useId()

  useEffect(() => {
    if (!open) return
    const onKey  = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [open])

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex h-5 w-5 items-center justify-center rounded-full text-gray-400 transition-colors
          hover:bg-gray-100 hover:text-gray-600"
      >
        <InfoOutlined style={{ fontSize: 15 }} />
      </button>
      {open && (
        <div
          id={id}
          role="tooltip"
          className="fixed inset-x-4 z-30 mt-2 w-auto rounded-xl bg-gray-900 p-3 text-xs
            leading-relaxed text-white shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-64"
        >
          {children}
        </div>
      )}
    </span>
  )
}

export default InfoTip
