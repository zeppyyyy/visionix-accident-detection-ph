// Pure helpers — no React / DOM imports.

export const plural = (n: number, one: string, many: string = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`

/** "+3", "−2" (real minus sign), "0". */
export const signed = (n: number, digits = 0): string =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`

/** 0.5 → "30s", 1.26 → "1.3m", null → null. */
export const formatMinutes = (min: number | null): string | null =>
  min == null ? null : min < 1 ? `${Math.round(min * 60)}s` : `${min.toFixed(1)}m`

/** cur − prev rounded to `digits`, or null when either side is missing. */
export const diff = (cur: number | null, prev: number | null, digits = 1): number | null =>
  cur == null || prev == null ? null : +(cur - prev).toFixed(digits)
