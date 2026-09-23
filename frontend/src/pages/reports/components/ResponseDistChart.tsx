import { Card } from '../../../components/ui/Card'

const VW  = 240
const VH  = 96
const PAD = { l: 22, r: 8, t: 20, b: 26 }
const PW  = VW - PAD.l - PAD.r
const PH  = VH - PAD.t - PAD.b
const N   = 4

interface ResponseDistChartProps {
  data: { label: string; count: number; fill: string }[]
}

export const ResponseDistChart = ({ data }: ResponseDistChartProps) => {
  const maxCount = Math.max(...data.map((d) => d.count), 1)
  const total    = data.reduce((s, d) => s + d.count, 0)
  const STEP     = PW / N
  const BAR_W    = Math.min(28, STEP - 6)

  return (
    <Card padded={false} className="p-3 card-enter anim-delay-3">
      <div className="flex items-center justify-between mb-0.5">
        <h3 className="text-sm font-semibold text-gray-800">Response Distribution</h3>
        <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full">
          {total} incidents
        </span>
      </div>
      <p className="text-[10px] text-gray-400 mb-2">Time from detection to dispatch</p>

      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="Response time distribution">
        {/* Grid lines */}
        {[0, Math.ceil(maxCount / 2), maxCount].map((v) => {
          const y = PAD.t + PH - (v / maxCount) * PH
          return (
            <g key={v}>
              <line x1={PAD.l} y1={y} x2={VW - PAD.r} y2={y} stroke="#f3f4f6" strokeWidth={1} />
              <text x={PAD.l - 4} y={y + 3.5} fontSize={8} fill="#d1d5db" textAnchor="end">{v}</text>
            </g>
          )
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const barH = d.count > 0 ? Math.max((d.count / maxCount) * PH, 4) : 2
          const x    = PAD.l + i * STEP + (STEP - BAR_W) / 2
          const y    = PAD.t + PH - barH
          const cx   = x + BAR_W / 2
          return (
            <g key={d.label}>
              <rect x={x.toFixed(1)} y={y.toFixed(1)} width={BAR_W} height={barH.toFixed(1)} rx={3} fill={d.fill} />
              <text x={cx.toFixed(1)} y={(y - 4).toFixed(1)} fontSize={9} fontWeight="600" fill={d.fill} textAnchor="middle">
                {d.count}
              </text>
              <text x={cx.toFixed(1)} y={VH - 4} fontSize={8} fill="#9ca3af" textAnchor="middle">
                {d.label}
              </text>
            </g>
          )
        })}
      </svg>
    </Card>
  )
}

export default ResponseDistChart
