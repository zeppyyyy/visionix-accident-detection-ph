import type { StoredAccident } from '../../../api/accidents'

// Colour of the small status dot — the label text comes from the shared STATUS_LABEL.
export const STATUS_DOT: Record<string, string> = {
  confirmed:  'bg-green-500',
  dispatched: 'bg-blue-500',
  escalated:  'bg-orange-500',
  pending:    'bg-amber-500',
  cleared:    'bg-gray-400',
  rejected:   'bg-red-500',
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export const dayLabel = (iso: string, now: Date = new Date()): string => {
  const d = new Date(iso)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)

  if (sameDay(d, now)) return 'Today'
  if (sameDay(d, yesterday)) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

export interface ClipGroup {
  label: string
  items: StoredAccident[]
}

/** Group an already newest-first list into consecutive day sections. */
export const groupByDay = (clips: StoredAccident[], now: Date = new Date()): ClipGroup[] => {
  const groups: ClipGroup[] = []
  for (const clip of clips) {
    const label = dayLabel(clip.detected_at, now)
    const last = groups[groups.length - 1]
    if (last && last.label === label) {
      last.items.push(clip)
    } else {
      groups.push({ label, items: [clip] })
    }
  }
  return groups
}

export const clipCountLabel = (n: number): string => `${n} ${n === 1 ? 'clip' : 'clips'}`

/** "Tuesday, September 24, 2026 · 2:14 PM" */
export const fmtDetected = (iso: string): string => {
  const d = new Date(iso)
  const date = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${date} · ${time}`
}
