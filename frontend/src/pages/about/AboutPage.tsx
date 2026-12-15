import {
  VideocamOutlined,
  MapOutlined,
  SmartToyOutlined,
  AssessmentOutlined,
  NotificationsActiveOutlined,
  ShieldOutlined,
} from '@mui/icons-material'

const STATS = [
  { value: '98.4%', label: 'Detection accuracy' },
  { value: '<10s',  label: 'Alert to dispatch' },
  { value: '24/7',  label: 'Continuous monitoring' },
  { value: '0',     label: 'Manual steps to alert' },
]

const CAPABILITIES = [
  {
    Icon: VideocamOutlined,
    title: 'Live Camera Grid',
    desc: 'Monitor all connected cameras from a single view. Each feed shows live status, stream health, and zone assignment at a glance.',
  },
  {
    Icon: SmartToyOutlined,
    title: 'AI Incident Detection',
    desc: 'The system automatically scans every feed for accidents, obstructions, and road hazards — no one needs to be watching to catch an event.',
  },
  {
    Icon: NotificationsActiveOutlined,
    title: 'Automated Dispatch',
    desc: 'The moment an incident is confirmed, responders are notified and routing begins. Detection to alert takes under 10 seconds.',
  },
  {
    Icon: MapOutlined,
    title: 'Live Map & Routing',
    desc: 'See all active incidents and camera locations on a live map. Dispatch units directly from the map with turn-by-turn route guidance.',
  },
  {
    Icon: AssessmentOutlined,
    title: 'Analytics & Reports',
    desc: 'Track incident trends, response times, and camera uptime over time. Export logs for review or reporting at any interval.',
  },
  {
    Icon: ShieldOutlined,
    title: 'Zone Health Monitoring',
    desc: 'Know which cameras are online, degraded, or offline at all times. Zone health scores update in real time as conditions change.',
  },
]

const VALUES = [
  {
    n: '01',
    title: 'No Manual Monitoring',
    desc: 'Operators should not need to watch every feed simultaneously. AI detection runs continuously so the system catches incidents even when no one is actively looking.',
  },
  {
    n: '02',
    title: 'Alerts That Mean Something',
    desc: 'False alerts erode trust and slow response. Detection is tuned for precision — every alert sent represents a confirmed event.',
  },
  {
    n: '03',
    title: 'Clarity Under Pressure',
    desc: 'When an incident fires, the interface should show exactly what is needed and nothing else. Responders need decisions, not dashboards.',
  },
  {
    n: '04',
    title: 'Data You Can Act On',
    desc: 'Historical incident data, response time trends, and zone health metrics should be readable by anyone — not locked behind complex tools.',
  },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Cameras detect',
    desc: 'Every connected camera streams continuously. The AI model scans each feed in real time for accidents, stalled vehicles, or hazards.',
  },
  {
    step: '02',
    title: 'System confirms',
    desc: 'A detected event is scored for confidence before an alert is raised. Low-confidence events are flagged for review, not sent as alerts.',
  },
  {
    step: '03',
    title: 'Responders are notified',
    desc: 'Confirmed incidents trigger immediate notifications. The incident appears on the live map with severity, camera source, and timestamp.',
  },
  {
    step: '04',
    title: 'Unit is dispatched',
    desc: 'Dispatch a responder unit directly from the map. Turn-by-turn routing guides the unit to the scene with live ETA tracking.',
  },
]

const TECH = [
  'React 18', 'TypeScript', 'Tailwind CSS v3', 'Vite + OXC',
  'React Leaflet', 'OSRM', 'CartoDB Positron', 'MUI Icons',
  'Visionix Model v1.0', 'OpenStreetMap', 'PostgreSQL', 'REST API',
]

const Label = ({ children }: { children: string }) => (
  <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.1em] mb-5">
    {children}
  </p>
)

export const AboutPage = () => (
  <div className="fixed top-[calc(4rem_+_env(safe-area-inset-top))] left-0 right-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))] lg:top-[6rem] lg:left-[5rem] lg:right-4 lg:bottom-4 overflow-y-auto scrollbar-thin-minimal card-enter anim-delay-0">
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-16 pb-20">

      {/* ── Hero ── */}
      <div className="mb-20">
        <div className="flex items-center gap-2.5 mb-10">
          <span className="w-7 h-7 rounded-lg bg-[#2B2B2B] flex items-center justify-center shrink-0">
            <img src="/logo_white.png" alt="Visionix" className="w-5 h-5 object-contain" />
          </span>
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-[0.1em]">
            Visionix Platform
          </span>
          <span className="flex items-center gap-1.5 text-[10px] font-semibold text-[#008080] bg-[#008080]/10 border border-[#008080]/20 px-2.5 py-1 rounded-full ml-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-[#008080] animate-pulse" />
            System Active
          </span>
        </div>
        <h1 className="text-5xl sm:text-6xl font-bold text-gray-900 leading-[1.05] tracking-tight mb-6">
          Detect incidents.<br />Dispatch faster.
        </h1>
        <p className="text-gray-500 text-lg leading-relaxed max-w-2xl">
          Visionix connects your CCTV infrastructure to an AI detection engine and emergency dispatch
          workflow — so incidents are caught automatically, responders are notified immediately,
          and nothing relies on someone watching a screen.
        </p>
      </div>

      {/* ── Stats ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-10">
          {STATS.map(({ value, label }) => (
            <div key={label}>
              <p className="text-5xl font-bold text-gray-900 tracking-tight tabular-nums">{value}</p>
              <p className="text-gray-400 text-sm mt-2 leading-snug">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── What Visionix Does ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>What Visionix Does</Label>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <p className="text-gray-700 text-base leading-relaxed">
            Visionix monitors all connected CCTV cameras in real time. When the AI detects an
            accident or hazard, the system immediately creates an incident, places it on the
            live map, and notifies your response team — without any manual input.
          </p>
          <p className="text-gray-500 text-base leading-relaxed">
            From there, operators can review the incident, dispatch a unit with one click, and
            track the responder's route to the scene. Every action is logged so performance can
            be reviewed and improved over time.
          </p>
        </div>
      </div>

      {/* ── Capabilities ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>Core Capabilities</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
          {CAPABILITIES.map(({ Icon, title, desc }) => (
            <div key={title} className="bg-white px-6 py-7">
              <div className="w-8 h-8 rounded-lg bg-[#008080]/10 flex items-center justify-center mb-4">
                <Icon style={{ fontSize: 16 }} className="text-[#008080]" />
              </div>
              <p className="text-gray-900 text-sm font-semibold mb-2">{title}</p>
              <p className="text-gray-400 text-[13px] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Design Principles ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>Design Principles</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-16 gap-y-10">
          {VALUES.map(({ n, title, desc }) => (
            <div key={n}>
              <p className="text-[#008080] text-sm font-mono font-semibold mb-3">{n}</p>
              <p className="text-gray-900 text-base font-semibold mb-2">{title}</p>
              <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── How It Works ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>How It Works</Label>
        <div className="relative pl-5 border-l border-gray-200 space-y-8">
          {HOW_IT_WORKS.map(({ step, title, desc }) => (
            <div key={step} className="relative">
              <div className="absolute -left-[1.3125rem] top-0 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#008080]" />
              <p className="text-[11px] font-semibold text-[#008080] uppercase tracking-[0.08em] mb-1">{step} — {title}</p>
              <p className="text-gray-600 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Built By ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>Built By</Label>
        <div className="flex items-start gap-4 p-5 bg-gray-50 rounded-2xl max-w-sm">
          <div className="w-11 h-11 rounded-xl bg-gray-900 flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-bold tracking-tight">JZ</span>
          </div>
          <div>
            <p className="text-gray-900 text-sm font-semibold leading-tight">
              John Francis Zuniga Robles
            </p>
            <p className="text-[#008080] text-xs font-medium mt-1">Lead Developer & System Architect</p>
            <p className="text-gray-400 text-xs mt-2 leading-relaxed">
              Frontend · AI Integration · System Design · UX
            </p>
          </div>
        </div>
      </div>

      {/* ── Tech Stack ── */}
      <div className="border-t border-gray-100 pt-12 mb-20">
        <Label>Technology Stack</Label>
        <div className="flex flex-wrap gap-2">
          {TECH.map((name) => (
            <span
              key={name}
              className="font-mono text-xs text-gray-600 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-md"
            >
              {name}
            </span>
          ))}
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="border-t border-gray-100 pt-8 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="w-6 h-6 rounded-md bg-[#2B2B2B] flex items-center justify-center shrink-0">
            <img src="/logo_white.png" alt="Visionix" className="w-4 h-4 object-contain" />
          </span>
          <span className="text-xs text-gray-400">Visionix · v1.0 · © 2024 Hagonoy LGU</span>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] text-[#008080] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-[#008080] animate-pulse" />
          All systems operational
        </span>
      </div>

    </div>
  </div>
)

export default AboutPage
