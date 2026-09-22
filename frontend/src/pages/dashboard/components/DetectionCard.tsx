const VW  = 200
const VH  = 48
const PAD = { l: 2, r: 2, t: 6, b: 4 }
const PW  = VW - PAD.l - PAD.r
const PH  = VH - PAD.t - PAD.b

const makeLine = (vals: number[], minV: number, maxV: number) => {
  const range = maxV - minV || 1
  return vals.map((v, i) => ({
    x: PAD.l + (i / (vals.length - 1)) * PW,
    y: PAD.t + PH - ((v - minV) / range) * PH,
  }))
}

const toPath = (pts: { x: number; y: number }[]) =>
  pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)},${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cpx  = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cpx},${prev.y.toFixed(1)} ${cpx},${p.y.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }, '')

interface DetectionCardProps {
  accuracy:          string
  events:            number
  falsePositiveRate: number
  accuracyTrend:     number[]
  className?:        string
}

export const DetectionCard = ({
  accuracy,
  events,
  falsePositiveRate,
  accuracyTrend,
  className = '',
}: DetectionCardProps) => {
  const minV  = Math.min(...accuracyTrend) - 0.5
  const maxV  = Math.max(...accuracyTrend) + 0.5
  const pts   = makeLine(accuracyTrend, minV, maxV)
  const line  = toPath(pts)
  const last  = pts[pts.length - 1]
  const bottomY = (PAD.t + PH).toFixed(1)
  const area  = `${line} L ${last.x.toFixed(1)},${bottomY} L ${PAD.l.toFixed(1)},${bottomY} Z`
  const delta = (accuracyTrend[accuracyTrend.length - 1] - accuracyTrend[0]).toFixed(1)
  const deltaGood = parseFloat(delta) >= 0

  return (
    <div className={`bg-white rounded-xl border border-gray-100 px-4 py-3.5 flex flex-col
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>

      {/* Label + badge */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.08em]">
          AI Detection
        </span>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-[#008080] bg-[#008080]/8 px-2 py-0.5 rounded-full">
          <span className="w-1 h-1 rounded-full bg-[#008080]" />
          Model active
        </span>
      </div>

      {/* Primary metric + delta */}
      <div className="flex items-baseline gap-2 mb-2.5">
        <span className="text-[2.25rem] font-bold leading-none text-gray-900 tabular-nums">{accuracy}</span>
        <span className="text-xs text-gray-400">precision</span>
        <span className={`ml-auto text-[10px] font-semibold ${deltaGood ? 'text-emerald-700' : 'text-red-500'}`}>
          {deltaGood ? '↑' : '↓'} {deltaGood ? '+' : ''}{delta}%
        </span>
      </div>

      {/* 7-day accuracy sparkline */}
      <div className="mb-2.5 -mx-0.5">
        <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" aria-label="7-day accuracy trend">
          <defs>
            <linearGradient id="detGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#008080" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#008080" stopOpacity="0"    />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#detGrad)" />
          <path
            d={line}
            fill="none"
            stroke="#008080"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={last.x.toFixed(1)} cy={last.y.toFixed(1)} r={3} fill="white" stroke="#008080" strokeWidth="1.5" />
          <circle cx={last.x.toFixed(1)} cy={last.y.toFixed(1)} r={1.5} fill="#008080" />
        </svg>
        <div className="flex items-center justify-between px-0.5 -mt-0.5">
          <span className="text-[9px] text-gray-300">Mon</span>
          <span className="text-[9px] text-gray-300">Today</span>
        </div>
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-3 mt-auto">
        <div>
          <p className="text-xs font-semibold text-gray-700 tabular-nums">{events.toLocaleString()}</p>
          <p className="text-[9px] text-gray-400">events</p>
        </div>
        <div className="w-px h-6 bg-gray-100 shrink-0" />
        <div>
          <p className="text-xs font-semibold text-gray-700 tabular-nums">{falsePositiveRate}%</p>
          <p className="text-[9px] text-gray-400">false alarm rate</p>
        </div>
      </div>
    </div>
  )
}

export default DetectionCard
