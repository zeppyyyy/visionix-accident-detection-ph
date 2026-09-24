import {
  VideocamOutlined,
  ReportProblemOutlined,
  MapOutlined,
  MemoryOutlined,
  FiberManualRecord,
} from '@mui/icons-material'
import { useLiveClock } from '../../monitoring/hooks/useLiveClock'

/* ── Static data ─────────────────────────────────────────────────────── */

const CAMERAS = { total: 17, online: 12, degraded: 3, offline: 2 }

const ZONES = [
  { name: 'Purok 1', active: 5, total: 7, wClass: 'w-[71%]', barColor: 'bg-[#008080]'    },
  { name: 'Purok 2', active: 3, total: 4, wClass: 'w-3/4',   barColor: 'bg-[#008080]'    },
  { name: 'Purok 3', active: 2, total: 2, wClass: 'w-full',  barColor: 'bg-emerald-400'  },
  { name: 'Purok 4', active: 2, total: 4, wClass: 'w-1/2',   barColor: 'bg-red-400'      },
]

const INCIDENTS = [
  { id: 'INC001', title: 'Vehicle Collision', severity: 'critical', camera: 'CCTV03', zone: 'Purok 1', time: '2h ago' },
  { id: 'INC002', title: 'Pedestrian Alert',  severity: 'warning',  camera: 'CCTV09', zone: 'Purok 2', time: '5h ago' },
  { id: 'INC004', title: 'Road Obstruction',  severity: 'warning',  camera: 'CCTV06', zone: 'Purok 1', time: '3h ago' },
]

const AI_STATS = [
  { label: 'Detection Accuracy', value: '98.4%'     },
  { label: 'Model',              value: 'Visionix v1.0' },
  { label: 'Avg Response',       value: '8.4 min'   },
  { label: 'Storage Used',       value: '62%'       },
]

const BAR_HEIGHTS = [55, 80, 45, 90, 60, 75, 40, 85, 65, 70]

/* ── Sub-components ──────────────────────────────────────────────────── */

const HealthRing = ({ pct }: { pct: number }) => {
  const R = 28, C = 2 * Math.PI * R
  const filled = C * (pct / 100)
  return (
    <div className="relative shrink-0">
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r={R} fill="none" stroke="#f3f4f6" strokeWidth="5" />
        <circle
          cx="36" cy="36" r={R} fill="none"
          stroke="url(#ringGradCtx)" strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${C - filled}`}
          transform="rotate(-90 36 36)"
        />
        <defs>
          <linearGradient id="ringGradCtx" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stopColor="#00b3b3" />
            <stop offset="100%" stopColor="#008080" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-gray-900 text-sm font-bold leading-none">{pct}%</span>
        <span className="text-gray-400 text-[9px] mt-0.5">Health</span>
      </div>
    </div>
  )
}

const ActivityBars = () => (
  <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
    {BAR_HEIGHTS.map((h, i) => (
      <div
        key={i}
        className="activity-bar bg-[#008080]/35"
        style={{ '--bar-h': `${h}%`, '--bar-delay': `${i * 160}ms` } as React.CSSProperties}
      />
    ))}
  </div>
)

const SectionLabel = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <p className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2.5">
    {icon}{text}
  </p>
)

const Divider = () => <div className="h-px bg-gray-100 my-1" />

/* ── Main component ──────────────────────────────────────────────────── */

export const ContextPanel = () => {
  const { dateStr, timeStr } = useLiveClock()
  const healthPct = Math.round((CAMERAS.online / CAMERAS.total) * 100)

  return (
    <div className="h-full flex flex-col bg-white rounded-xl overflow-hidden
      shadow-[0_2px_20px_rgba(0,0,0,0.06),0_1px_4px_rgba(0,0,0,0.04)]
      card-enter anim-delay-1">

      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-gray-100 shrink-0">
        <div className="flex items-center justify-between mb-0.5">
          <h2 className="text-gray-800 text-sm font-semibold">System Context</h2>
          <span className="flex items-center gap-1.5 text-[10px] text-[#008080] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#008080] animate-pulse" />
            Live
          </span>
        </div>
        <p className="text-gray-400 text-[10px]">AI has full access · {dateStr} {timeStr}</p>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto scrollbar-thin-minimal min-h-0 px-4 py-4 space-y-4">

        {/* System health */}
        <section>
          <SectionLabel icon={<MemoryOutlined style={{ fontSize: 11 }} />} text="System Health" />
          <div className="flex items-center gap-4">
            <HealthRing pct={healthPct} />
            <div className="flex-1 space-y-2.5">
              {[
                { label: 'AI Detection', value: '98.4%', bar: 'bg-[#008080]',   wClass: 'w-[98%]' },
                { label: 'Uptime',       value: '99.1%', bar: 'bg-emerald-400', wClass: 'w-[99%]' },
                { label: 'Storage',      value: '62%',   bar: 'bg-indigo-400',  wClass: 'w-[62%]' },
              ].map(({ label, value, bar, wClass }) => (
                <div key={label}>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-500 text-[10px]">{label}</span>
                    <span className="text-gray-700 text-[10px] font-semibold">{value}</span>
                  </div>
                  <div className="h-1 rounded-full bg-gray-100 overflow-hidden">
                    <div className={`h-full rounded-full ${bar} ${wClass}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Divider />

        {/* Camera fleet */}
        <section>
          <SectionLabel icon={<VideocamOutlined style={{ fontSize: 11 }} />} text="Camera Fleet" />
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { val: CAMERAS.online,   label: 'Online',   dot: 'bg-emerald-400', num: 'text-emerald-600' },
              { val: CAMERAS.degraded, label: 'Degraded', dot: 'bg-amber-400',   num: 'text-amber-600'   },
              { val: CAMERAS.offline,  label: 'Offline',  dot: 'bg-red-400',     num: 'text-red-500'     },
            ].map(({ val, label, dot, num }) => (
              <div key={label} className="flex flex-col items-center gap-1.5 bg-gray-50 rounded-xl py-2.5 border border-gray-100">
                <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                <span className={`text-base font-bold leading-none ${num}`}>{val}</span>
                <span className="text-gray-400 text-[9px]">{label}</span>
              </div>
            ))}
          </div>
          <p className="text-gray-300 text-[10px] text-center mt-1.5">{CAMERAS.total} cameras total</p>
        </section>

        <Divider />

        {/* Zone coverage */}
        <section>
          <SectionLabel icon={<MapOutlined style={{ fontSize: 11 }} />} text="Zone Coverage" />
          <div className="space-y-2.5">
            {ZONES.map((z) => (
              <div key={z.name}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-gray-600 text-xs">{z.name}</span>
                  <span className="text-gray-400 text-[10px]">{z.active}/{z.total}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${z.barColor} ${z.wClass}`} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <Divider />

        {/* Active incidents */}
        <section>
          <SectionLabel icon={<ReportProblemOutlined style={{ fontSize: 11 }} />} text="Active Incidents" />
          <div className="space-y-1.5">
            {INCIDENTS.map((inc) => (
              <div
                key={inc.id}
                className="flex items-start gap-2 p-2.5 bg-gray-50 rounded-xl border border-gray-100
                  hover:bg-gray-100 transition-colors"
              >
                <FiberManualRecord
                  className={inc.severity === 'critical' ? 'text-red-400' : 'text-amber-400'}
                  style={{ fontSize: 8, marginTop: 4, flexShrink: 0 }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-gray-700 text-xs font-medium truncate">{inc.title}</p>
                  <p className="text-gray-400 text-[10px]">{inc.camera} · {inc.zone} · {inc.time}</p>
                </div>
                <span className={`text-[9px] font-bold px-1.5 py-px rounded-full shrink-0 ${
                  inc.severity === 'critical'
                    ? 'text-red-500 bg-red-50 border border-red-100'
                    : 'text-amber-600 bg-amber-50 border border-amber-100'
                }`}>
                  {inc.severity === 'critical' ? 'CRIT' : 'WARN'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <Divider />

        {/* AI system */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <SectionLabel icon={<MemoryOutlined style={{ fontSize: 11 }} />} text="AI System" />
            <ActivityBars />
          </div>
          <div className="space-y-2">
            {AI_STATS.map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-gray-400 text-xs">{label}</span>
                <span className="text-gray-700 text-xs font-semibold font-mono">{value}</span>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  )
}

export default ContextPanel
