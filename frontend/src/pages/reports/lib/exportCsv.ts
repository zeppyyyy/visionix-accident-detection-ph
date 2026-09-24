// Pure — no React / DOM imports.

export interface CsvIncident {
  id:          string
  title:       string
  severity:    string
  camera:      string
  zone:        string
  date:        string
  responseMin: number
  status:      string
  plates:      string[]
}

export interface CsvInput {
  range:       string
  generatedAt: Date
  summary:     { label: string; value: string }[]
  incidents:   CsvIncident[]
}

/**
 * Quote/escape one CSV cell. String cells that start with = + - @ (or tab/CR) are prefixed with a
 * single quote so spreadsheet apps do not evaluate them as formulas (incident titles come from data).
 * Numbers are written as-is.
 */
export const csvCell = (v: string | number): string => {
  if (typeof v === 'number') return String(v)
  let s = v
  if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

export const buildReportCsv = (i: CsvInput): string => {
  const rows: (string | number)[][] = [
    ['Report', 'Visionix Reports & Analytics'],
    ['Period', i.range],
    ['Generated', i.generatedAt.toISOString()],
    [],
    ['Metric', 'Value'],
    ...i.summary.map((s) => [s.label, s.value]),
    [],
    ['id', 'title', 'severity', 'camera', 'zone', 'date', 'responseMin', 'status', 'plates'],
    ...i.incidents.map((n) => [
      n.id, n.title, n.severity, n.camera, n.zone, n.date, n.responseMin, n.status, n.plates.join(';'),
    ]),
  ]
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export const csvFilename = (range: string, now: Date): string =>
  `visionix-report-${range}-${now.toISOString().slice(0, 10)}.csv`
