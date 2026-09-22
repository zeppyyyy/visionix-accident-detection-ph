import type { SystemComponent } from '../hooks/useDashboardData'

const STATUS = {
  healthy: { dot: 'bg-emerald-400', label: 'Healthy', text: 'text-emerald-700', bar: 'bg-emerald-400' },
  warning: { dot: 'bg-amber-400',   label: 'Warn',    text: 'text-amber-700',   bar: 'bg-amber-400'   },
  offline: { dot: 'bg-red-500',     label: 'Offline', text: 'text-red-600',     bar: 'bg-red-400'     },
}

export const SystemHealthPanel = ({ components }: { components: SystemComponent[] }) => (
  <div className="flex items-stretch gap-3 h-full">
    {components.map((c, i) => {
      const s = STATUS[c.status]
      return (
        <div key={c.name} className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-600">{c.name}</span>
            <span className={`flex items-center gap-1 text-[9px] font-semibold ${s.text}`}>
              <span className={`w-1 h-1 rounded-full ${s.dot}`} />
              {s.label}
            </span>
          </div>
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`severity-bar ${s.bar}`}
              style={{ '--bar-w': `${c.pct}%` } as React.CSSProperties}
            />
          </div>
          <p className="text-[9px] text-gray-400 leading-tight truncate">{c.detail}</p>
        </div>
      )
    })}
  </div>
)

export default SystemHealthPanel
