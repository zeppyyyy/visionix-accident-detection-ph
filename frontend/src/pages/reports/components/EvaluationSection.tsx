import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  createEvaluationRecord, fetchEvaluationSummary, fetchPlateReads, verifyPlateRead,
  type EvalMetric, type EvaluationSummary, type PlateRead,
} from '../../../api/evaluation'
import { useAuth } from '../../../contexts/AuthContext'
import { Card } from '../../../components/ui/Card'

const fmt = (m: EvalMetric) => {
  if (m.value === null) return '—'
  if (m.unit === '%') return `${m.value.toFixed(1)}%`
  if (m.unit === 'ms') return `${Math.round(m.value)} ms`
  if (m.unit === 'fps') return `${m.value.toFixed(1)} fps`
  return String(m.value)
}

const MetricCard = ({ m }: { m: EvalMetric }) => {
  const measured = m.status === 'measured'
  return (
    <Card padded={false} className="p-4 sm:p-5 flex flex-col gap-2 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{m.label}</span>
        <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${
          measured ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
          {measured ? 'Measured' : 'Not measured'}
        </span>
      </div>
      <p className={`text-[30px] font-semibold leading-none tracking-tight tabular-nums ${measured ? 'text-gray-900' : 'text-gray-300'}`}>
        {fmt(m)}
      </p>
      <p className="text-xs text-gray-600">{m.note}</p>
      <p className="mt-auto text-[11px] text-gray-400">Source: {m.source}</p>
    </Card>
  )
}

const RecordForm = ({ onSaved }: { onSaved: () => void }) => {
  const [kind, setKind]         = useState<'detection_distance' | 'ground_truth_review' | 'other'>('detection_distance')
  const [label, setLabel]       = useState('')
  const [value, setValue]       = useState('')
  const [unit, setUnit]         = useState('m')
  const [conditions, setConds]  = useState('')
  const [error, setError]       = useState<string | null>(null)
  const [busy, setBusy]         = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await createEvaluationRecord({
        kind,
        label: label.trim(),
        value_number: value === '' ? null : Number(value),
        unit: unit.trim() || null,
        conditions: conditions.trim() || null,
      })
      setLabel(''); setValue(''); setConds('')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the record.')
    } finally {
      setBusy(false)
    }
  }

  const field = 'h-11 w-full rounded-xl bg-gray-100 px-3 text-[15px] text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008080]/40'

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-500">Test type</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={field}>
          <option value="detection_distance">Detection distance</option>
          <option value="ground_truth_review">Ground-truth review (true accidents in footage)</option>
          <option value="other">Other measurement</option>
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-500">Label</span>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Car detected at 10 m" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-500">Value</span>
        <input type="number" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-500">Unit</span>
        <input value={unit} onChange={(e) => setUnit(e.target.value)} className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-gray-500">Test conditions</span>
        <input value={conditions} onChange={(e) => setConds(e.target.value)}
          placeholder="Lighting, resolution, lens, weather, vehicle" className={field} />
      </label>
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy || !label.trim()}
          className="h-11 rounded-xl bg-[#008080] px-5 text-[15px] font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
          {busy ? 'Saving…' : 'Save record'}
        </button>
      </div>
    </form>
  )
}

const PlateVerifier = () => {
  const [reads, setReads]   = useState<PlateRead[]>([])
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [error, setError]   = useState<string | null>(null)

  const load = useCallback(() => {
    fetchPlateReads().then(setReads).catch(() => setError('Could not load plate reads.'))
  }, [])
  useEffect(() => { load() }, [load])

  const save = async (id: number) => {
    const text = (drafts[id] ?? '').trim()
    if (!text) return
    try {
      await verifyPlateRead(id, text)
      setReads((rs) => rs.filter((r) => r.id !== id))
    } catch {
      setError('Could not save this check.')
    }
  }

  if (reads.length === 0) {
    return <p className="text-sm text-gray-400">No plate reads waiting for a check.</p>
  }
  return (
    <ul className="divide-y divide-gray-100">
      {reads.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-gray-900">Read as <span className="font-semibold">{r.plate_text}</span></p>
            <p className="text-xs text-gray-500">{r.camera_id} · plate crop {r.crop_width} px wide</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={drafts[r.id] ?? ''}
              onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
              placeholder="True plate"
              aria-label="True plate"
              className="h-11 w-40 rounded-xl bg-gray-100 px-3 text-[15px] uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008080]/40"
            />
            <button type="button" onClick={() => save(r.id)}
              className="h-11 rounded-xl bg-[#008080] px-4 text-[15px] font-semibold text-white active:scale-[0.98]">
              Save
            </button>
          </div>
        </li>
      ))}
      {error && <li role="alert" className="pt-2 text-sm text-red-600">{error}</li>}
    </ul>
  )
}

export const EvaluationSection = ({ days }: { days: number }) => {
  const { hasRole } = useAuth()
  const isAdmin = hasRole('admin')
  const [summary, setSummary] = useState<EvaluationSummary | null>(null)
  const [error, setError]     = useState<string | null>(null)

  const load = useCallback(() => {
    fetchEvaluationSummary(days).then((s) => { setSummary(s); setError(null) })
      .catch(() => setError('Could not load the evaluation.'))
  }, [days])
  useEffect(() => { load() }, [load])

  if (error) return <p role="alert" className="text-sm text-red-600">{error}</p>
  if (!summary) return <p className="text-sm text-gray-400">Loading evaluation…</p>

  const groups = Array.from(new Set(summary.metrics.map((m) => m.group)))

  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <div key={g} className="space-y-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">{g}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summary.metrics.filter((m) => m.group === g).map((m) => <MetricCard key={m.key} m={m} />)}
          </div>
        </div>
      ))}

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Plate accuracy by resolution</h3>
        <Card className="p-4 sm:p-5">
          <ul className="divide-y divide-gray-100">
            {summary.plate_buckets.map((b) => (
              <li key={b.label} className="flex items-center justify-between py-3">
                <span className="text-[15px] text-gray-800">{b.label}</span>
                <span className="text-[15px] tabular-nums text-gray-900">
                  {b.accuracy === null ? <span className="text-gray-400">Not measured</span>
                    : `${(b.accuracy * 100).toFixed(1)}% (${b.correct}/${b.verified})`}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Detection distance tests</h3>
        <Card className="p-4 sm:p-5">
          {summary.detection_distance.length === 0 ? (
            <p className="text-sm text-gray-400">No distance tests recorded in this period.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {summary.detection_distance.map((d) => (
                <li key={d.id} className="py-3">
                  <p className="text-[15px] text-gray-900">{d.label}{d.value !== null && <span className="tabular-nums"> · {d.value} {d.unit ?? ''}</span>}</p>
                  {d.conditions && <p className="text-xs text-gray-500">{d.conditions}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {isAdmin && (
        <div className="space-y-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Record a test</h3>
          <Card className="p-4 sm:p-5"><RecordForm onSaved={load} /></Card>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Plate verification</h3>
        <Card className="p-4 sm:p-5"><PlateVerifier /></Card>
      </div>
    </div>
  )
}

export default EvaluationSection
