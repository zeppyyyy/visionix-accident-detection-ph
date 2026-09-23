import { Card } from '../../../components/ui/Card'

const COLOR_BG: Record<string, string> = {
  '#008080': 'bg-[#008080]',
  '#3b82f6': 'bg-blue-500',
  '#8b5cf6': 'bg-violet-500',
  '#f59e0b': 'bg-amber-400',
}

interface ZoneBarChartProps {
  data: { name: string; value: number; color: string }[]
}

export const ZoneBarChart = ({ data }: ZoneBarChartProps) => {
  const total = data.reduce((s, z) => s + z.value, 0)
  const max   = Math.max(...data.map((z) => z.value), 1)

  return (
    <Card padded={false} className="p-3 card-enter anim-delay-3">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-800">By Zone</h3>
        <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full">
          {total} total
        </span>
      </div>

      <div className="space-y-2.5">
        {data.map((z) => {
          const pct    = Math.round((z.value / total) * 100)
          const barPct = (z.value / max) * 100
          const dotCls = COLOR_BG[z.color] ?? 'bg-gray-400'

          return (
            <div key={z.name}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                  <span className="text-xs font-medium text-gray-600">{z.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-900 tabular-nums">{z.value}</span>
                  <span className="text-[10px] text-gray-400 tabular-nums">{pct}%</span>
                </div>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <svg
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  width="100%"
                  height="8"
                  aria-hidden="true"
                >
                  <rect x={0} y={0} width={barPct.toFixed(1)} height={8} rx={3} fill={z.color} />
                </svg>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export default ZoneBarChart
