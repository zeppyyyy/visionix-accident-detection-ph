import { useCallback, useEffect, useState } from 'react'
import { approveAdmin, fetchPendingAdmins, type AuthUser } from '../../api/auth'
import { Card } from '../../components/ui/Card'

export const ApprovalsPage = () => {
  const [requests, setRequests] = useState<AuthUser[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [busyId, setBusyId]     = useState<number | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    fetchPendingAdmins()
      .then((rows) => { setRequests(rows); setError(null) })
      .catch(() => setError('Could not load requests.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const approve = async (id: number) => {
    setBusyId(id)
    try {
      await approveAdmin(id)
      setRequests((rs) => rs.filter((r) => r.id !== id))
    } catch {
      setError('Could not approve this request. Refresh and try again.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-gray-900">Access requests</h1>
        <p className="mt-1 text-sm text-gray-500">Administrator requests waiting for approval.</p>
      </div>

      <Card className="p-0">
        {loading ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">Loading…</p>
        ) : requests.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">No requests are waiting.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium text-gray-900">{r.email}</p>
                  <p className="text-xs text-gray-500">Requests administrator access</p>
                </div>
                <button
                  type="button"
                  onClick={() => approve(r.id)}
                  disabled={busyId === r.id}
                  className="shrink-0 rounded-full bg-[#008080] px-4 py-2 text-sm font-semibold text-white
                    transition active:scale-95 hover:bg-teal-700 disabled:opacity-40"
                >
                  {busyId === r.id ? 'Approving…' : 'Approve'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

export default ApprovalsPage
