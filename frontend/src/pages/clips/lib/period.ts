// Date-period filter for the Clips page. Pure: every function takes `now` explicitly.

export type PeriodKind =
  | 'all' | 'today' | '7d' | '30d' | 'month' | 'year' | 'monthYear' | 'custom'

export interface PeriodState {
  kind:  PeriodKind
  year:  number          // used by 'monthYear'
  month: number | null   // 0-11, or null = the whole year ('monthYear')
  from:  string          // 'YYYY-MM-DD' ('custom'), '' = open-ended
  to:    string          // 'YYYY-MM-DD' ('custom'), '' = open-ended
}

/** Local-time boundaries. `since` is inclusive, `until` is exclusive. */
export interface DateRange {
  since?: Date
  until?: Date
}

export const PERIOD_OPTIONS: { value: PeriodKind; label: string }[] = [
  { value: 'all',       label: 'All time'      },
  { value: 'today',     label: 'Today'         },
  { value: '7d',        label: 'Last 7 days'   },
  { value: '30d',       label: 'Last 30 days'  },
  { value: 'month',     label: 'This month'    },
  { value: 'year',      label: 'This year'     },
  { value: 'monthYear', label: 'Month & year'  },
  { value: 'custom',    label: 'Custom range'  },
]

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export const defaultPeriod = (now: Date): PeriodState => ({
  kind: 'all', year: now.getFullYear(), month: null, from: '', to: '',
})

export const isDefaultPeriod = (p: PeriodState): boolean => p.kind === 'all'

const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays    = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** 'YYYY-MM-DD' → local midnight, or null when empty/invalid. */
export const parseLocalDate = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3])
  const date = new Date(y, mo, d)
  // reject overflow such as 2026-02-31
  return date.getFullYear() === y && date.getMonth() === mo && date.getDate() === d ? date : null
}

export const resolvePeriod = (p: PeriodState, now: Date): DateRange => {
  const today = startOfDay(now)
  switch (p.kind) {
    case 'all':   return {}
    case 'today': return { since: today, until: addDays(today, 1) }
    case '7d':    return { since: addDays(today, -6),  until: addDays(today, 1) }
    case '30d':   return { since: addDays(today, -29), until: addDays(today, 1) }
    case 'month': return {
      since: new Date(now.getFullYear(), now.getMonth(), 1),
      until: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    }
    case 'year':  return {
      since: new Date(now.getFullYear(), 0, 1),
      until: new Date(now.getFullYear() + 1, 0, 1),
    }
    case 'monthYear':
      return p.month === null
        ? { since: new Date(p.year, 0, 1), until: new Date(p.year + 1, 0, 1) }
        : { since: new Date(p.year, p.month, 1), until: new Date(p.year, p.month + 1, 1) }
    case 'custom': {
      let a = parseLocalDate(p.from)
      let b = parseLocalDate(p.to)
      if (a && b && a > b) [a, b] = [b, a]          // tolerate reversed dates
      return {
        since: a ?? undefined,
        until: b ? addDays(b, 1) : undefined,       // "to" day is inclusive
      }
    }
  }
}

const fmtDay = (d: Date): string =>
  d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/** Short human description of the active period, or null for "All time". */
export const periodSummary = (p: PeriodState, now: Date): string | null => {
  switch (p.kind) {
    case 'all':   return null
    case 'today': return 'Today'
    case '7d':    return 'Last 7 days'
    case '30d':   return 'Last 30 days'
    case 'month': return `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`
    case 'year':  return String(now.getFullYear())
    case 'monthYear':
      return p.month === null ? String(p.year) : `${MONTH_NAMES[p.month]} ${p.year}`
    case 'custom': {
      const { since, until } = resolvePeriod(p, now)
      const last = until ? addDays(until, -1) : undefined
      if (since && last) return `${fmtDay(since)} – ${fmtDay(last)}`
      if (since)         return `From ${fmtDay(since)}`
      if (last)          return `Until ${fmtDay(last)}`
      return 'Custom range'
    }
  }
}
