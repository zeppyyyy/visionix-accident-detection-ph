// frontend/src/pages/reports/components/ExportMenu.tsx
import { useEffect, useRef, useState } from 'react'
import { FileDownloadOutlined, ExpandMoreOutlined } from '@mui/icons-material'

interface Props {
  onCsv:     () => void
  onPrint:   () => void
  disabled?: boolean
}

export const ExportMenu = ({ onCsv, onPrint, disabled = false }: Props) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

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

  const choose = (fn: () => void) => () => { setOpen(false); fn() }

  return (
    <div ref={ref} className="relative print:hidden">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-xl bg-[#008080] px-4 py-2 text-xs font-semibold text-white shadow-sm
          transition-colors hover:bg-[#006666] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FileDownloadOutlined style={{ fontSize: 15 }} />
        Export
        <ExpandMoreOutlined style={{ fontSize: 16 }} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-lg"
        >
          <button type="button" role="menuitem" onClick={choose(onCsv)}
            className="block w-full px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50">
            Download CSV
          </button>
          <button type="button" role="menuitem" onClick={choose(onPrint)}
            className="block w-full px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50">
            Print / save as PDF
          </button>
        </div>
      )}
    </div>
  )
}

export default ExportMenu
