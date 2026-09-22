import type { Responder } from '../hooks/useDashboardData'

const STATUS = {
  available:  { dot: 'bg-emerald-400', pill: 'text-emerald-700 bg-emerald-50', label: 'Available'  },
  responding: { dot: 'bg-amber-400',   pill: 'text-amber-700 bg-amber-50',     label: 'Responding' },
  'off-duty': { dot: 'bg-gray-300',    pill: 'text-gray-500 bg-gray-50',       label: 'Off duty'   },
}

const initials = (name: string) =>
  name.split(' ').map(n => n[0]).slice(0, 2).join('')

const AVATAR_COLORS = [
  'bg-[#008080]', 'bg-indigo-500', 'bg-violet-500', 'bg-slate-500', 'bg-teal-600',
]

export const RespondersList = ({ responders }: { responders: Responder[] }) => {
  const available  = responders.filter(r => r.status === 'available').length
  const responding = responders.filter(r => r.status === 'responding').length

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Summary row */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-xs text-gray-600"><strong className="font-semibold">{available}</strong> available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          <span className="text-xs text-gray-600"><strong className="font-semibold">{responding}</strong> responding</span>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal space-y-1">
        {responders.map((r, i) => {
          const s = STATUS[r.status]
          return (
            <div
              key={r.id}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className={`w-7 h-7 rounded-lg ${AVATAR_COLORS[i % AVATAR_COLORS.length]} flex items-center justify-center shrink-0`}>
                <span className="text-white text-[10px] font-bold">{initials(r.name)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate leading-tight">{r.name}</p>
                <p className="text-[10px] text-gray-400 leading-tight">{r.role}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                <span className={`text-[10px] font-medium ${s.pill}`}>{s.label}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default RespondersList
