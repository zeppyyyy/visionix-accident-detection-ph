import { plural } from './format.ts'

export interface HeadlineInput {
  range:         '7D' | '30D' | '90D' | '1Y'
  total:         number
  /** this period minus previous period; null when there is no previous-period data */
  totalDelta:    number | null
  /** percent 0-100; null when there are no incidents */
  resRate:       number | null
  /** offline + degraded cameras */
  needAttention: number
  cameraCount:   number
}

const DAYS = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365 } as const

export const buildHeadline = (h: HeadlineInput): string => {
  const days   = DAYS[h.range]
  const parts: string[] = []

  if (h.total === 0) {
    parts.push(`No incidents in the last ${days} days.`)
  } else {
    let cmp = ''
    if (h.totalDelta !== null) {
      cmp = h.totalDelta < 0 ? `, ${Math.abs(h.totalDelta)} fewer than the previous ${days}`
          : h.totalDelta > 0 ? `, ${h.totalDelta} more than the previous ${days}`
          : `, the same as the previous ${days}`
    }
    parts.push(`${plural(h.total, 'incident')} in the last ${days} days${cmp}.`)
    if (h.resRate !== null) parts.push(`${h.resRate}% were resolved.`)
  }

  if (h.needAttention > 0) {
    parts.push(`${plural(h.needAttention, 'camera')} ${h.needAttention === 1 ? 'needs' : 'need'} attention.`)
  } else if (h.cameraCount > 0) {
    parts.push(`All ${h.cameraCount} ${h.cameraCount === 1 ? 'camera is' : 'cameras are'} healthy.`)
  }

  return parts.join(' ')
}
