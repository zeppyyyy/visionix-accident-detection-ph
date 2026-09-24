// Pure helpers — no React / DOM imports so they can be exercised from a plain Node script.

export interface Pt  { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

/** Smooth cubic path through points. */
export const smoothPath = (pts: Pt[]): string =>
  pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cx   = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cx},${prev.y.toFixed(1)} ${cx},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }, '')

/**
 * Map values to points inside `box`. `count` spreads x by that many slots (defaults to
 * values.length) so a shorter series can be aligned to a longer one index-for-index.
 */
export const scalePoints = (
  values: number[], box: Box, max: number, count: number = values.length,
): Pt[] =>
  values.map((v, i) => ({
    x: box.x + (count > 1 ? (i / (count - 1)) * box.w : box.w / 2),
    y: box.y + box.h - (Math.min(Math.max(v, 0), max) / (max > 0 ? max : 1)) * box.h,
  }))

const STEPS = [1, 2, 3, 4, 5, 6, 8, 10]

/** Round-number axis ticks from 0 up to at least `max`: e.g. 6 → [0,2,4,6], 7 → [0,3,6,9]. */
export const niceTicks = (max: number, intervals = 3): number[] => {
  const top = Math.max(1, Math.ceil(max))
  if (top <= intervals) return Array.from({ length: top + 1 }, (_, i) => i)
  const rough = top / intervals
  const pow   = Math.pow(10, Math.floor(Math.log10(rough)))
  const step  = (STEPS.find((s) => s * pow >= rough) ?? 10) * pow
  return Array.from({ length: intervals + 1 }, (_, i) => i * step)
}

/** Index of the x in `xs` closest to `x`. */
export const nearestIndex = (xs: number[], x: number): number => {
  let best = 0
  for (let i = 1; i < xs.length; i++) {
    if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i
  }
  return best
}

/** Which of `count` x-axis labels to show (at most ~`max`), always including first and last. */
export const evenLabelIndexes = (count: number, max = 6): number[] => {
  if (count <= max) return Array.from({ length: count }, (_, i) => i)
  const step = Math.ceil((count - 1) / (max - 1))
  const out: number[] = []
  for (let i = 0; i < count; i += step) out.push(i)
  const last = out[out.length - 1]
  if (last !== count - 1) {
    if (count - 1 - last < step * 0.6) out[out.length - 1] = count - 1
    else out.push(count - 1)
  }
  return out
}

/** Split a series with null gaps into continuous runs of points. */
export const lineSegments = (
  values: (number | null)[], toPt: (v: number, i: number) => Pt,
): Pt[][] => {
  const segs: Pt[][] = []
  let cur: Pt[] = []
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) { segs.push(cur); cur = [] }
    } else {
      cur.push(toPt(v, i))
    }
  })
  if (cur.length) segs.push(cur)
  return segs
}

/** Lower bound in minutes of a backend bucket label: "< 5m"→0, "5–10m"→5, "10–15m"→10, "15+ m"→15. */
export const bucketLowerBound = (label: string): number =>
  label.trim().startsWith('<') ? 0 : parseFloat(label) || 0
