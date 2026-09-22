const VW  = 200
const VH  = 36
const PAD = { t: 2, b: 2, l: 2, r: 2 }
const PW  = VW - PAD.l - PAD.r
const PH  = VH - PAD.t - PAD.b

const makePath = (vals: number[]) => {
  const max   = Math.max(...vals)
  const min   = Math.min(...vals)
  const range = max - min || 1
  const pts   = vals.map((v, i) => ({
    x: PAD.l + (i / (vals.length - 1)) * PW,
    y: PAD.t + PH * (1 - (v - min) / range),
  }))
  const line = pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cpx  = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cpx},${prev.y.toFixed(1)} ${cpx},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }, '')
  const bY   = (PAD.t + PH).toFixed(1)
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)},${bY} L ${pts[0].x.toFixed(1)},${bY} Z`
  return { line, area }
}

interface AvgResponseChartProps {
  avgMin: number
  delta:  number
  trend:  number[]
}

export const AvgResponseChart = ({ avgMin, delta, trend }: AvgResponseChartProps) => {
  const { line, area } = makePath(trend)
  const improved = delta <= 0

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        <span className="text-2xl font-bold text-gray-900 leading-none">{avgMin}</span>
        <span className="text-xs text-gray-400 mb-px">min avg</span>
        <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
          improved ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'
        }`}>
          {improved ? '↓' : '↑'} {Math.abs(delta)}%
        </span>
      </div>

      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="Response time trend">
        <defs>
          <linearGradient id="rspGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#008080" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#008080" stopOpacity="0"    />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#rspGrad)" />
        <path
          d={line}
          fill="none"
          stroke="#008080"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
          className="trend-line"
        />
      </svg>

      <p className="text-[10px] text-gray-400">vs. last week</p>
    </div>
  )
}

export default AvgResponseChart
