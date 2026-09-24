// frontend/src/pages/reports/hooks/useChartHover.ts
import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { nearestIndex } from '../lib/chartMath'

/**
 * Hover / touch / keyboard (←/→, Esc) readout for an SVG chart. `xs` are the data points' x
 * positions in the chart's viewBox coordinates; `vw` is the viewBox width.
 */
export const useChartHover = (xs: number[], vw: number) => {
  const [index, setIndex] = useState<number | null>(null)

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width === 0 || xs.length === 0) return
    setIndex(nearestIndex(xs, ((e.clientX - rect.left) / rect.width) * vw))
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (xs.length === 0) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setIndex((i) => Math.min((i ?? -1) + 1, xs.length - 1))
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setIndex((i) => Math.min(Math.max((i ?? xs.length) - 1, 0), xs.length - 1))
    } else if (e.key === 'Escape') {
      setIndex(null)
    }
  }

  const clear = () => setIndex(null)

  // Caller's svg should carry touch-pan-y to support vertical scrolling on touch.
  return {
    index: index !== null && index < xs.length ? index : null,
    handlers: {
      onPointerMove,
      onPointerDown: onPointerMove,
      onPointerLeave: (e: PointerEvent<SVGSVGElement>) => { if (e.pointerType !== 'touch') clear() },
      onPointerCancel: clear,
      onBlur: clear,
      onKeyDown,
    },
  }
}
