export const MapLegend = () => (
  <div className="px-4 py-3 bg-[#141414]/90 backdrop-blur-md border border-white/[0.08] rounded-xl shadow-lg card-enter anim-delay-2">
    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2.5">Legend</p>

    <div className="space-y-1.5">
      <LegendRow dot="bg-[#008080]"  label="Camera — Online" />
      <LegendRow dot="bg-yellow-400" label="Camera — Degraded" />
      <LegendRow dot="bg-red-400"    label="Camera — Offline" />
    </div>

    <div className="my-2.5 border-t border-white/[0.07]" />

    <div className="space-y-1.5">
      <LegendRow dot="bg-red-400 animate-pulse" label="Incident — Critical (active)" size="lg" />
      <LegendRow dot="bg-yellow-400"            label="Incident — Warning" size="lg" />
      <LegendRow dot="bg-gray-500"              label="Incident — Resolved" size="lg" />
    </div>

    <div className="my-2.5 border-t border-white/[0.07]" />

    <div className="space-y-1.5">
      {[
        { color: '#008080', label: 'Purok 1' },
        { color: '#3b82f6', label: 'Purok 2' },
        { color: '#8b5cf6', label: 'Purok 3' },
        { color: '#f59e0b', label: 'Purok 4' },
      ].map(({ color, label }) => (
        <div key={label} className="flex items-center gap-2">
          <div
            className="w-8 h-3 rounded-sm shrink-0 border"
            style={{ background: `${color}20`, borderColor: `${color}60` }}
          />
          <span className="text-gray-400 text-[10px]">{label} zone</span>
        </div>
      ))}
    </div>
  </div>
)

const LegendRow = ({
  dot,
  label,
  size = 'sm',
}: {
  dot: string
  label: string
  size?: 'sm' | 'lg'
}) => (
  <div className="flex items-center gap-2">
    <span className={`${size === 'lg' ? 'w-3 h-3' : 'w-2.5 h-2.5'} rounded-full shrink-0 ${dot}`} />
    <span className="text-gray-400 text-[10px]">{label}</span>
  </div>
)

export default MapLegend
