import { useEffect, useState, type ReactNode } from 'react'
import {
  VideocamOutlined,
  ReportProblemOutlined,
  LockOutlined,
  LanguageOutlined,
  LocationOnOutlined,
  InfoOutlined,
} from '@mui/icons-material'
import { Card } from '../../components/ui/Card'
import { useAuth } from '../../contexts/AuthContext'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { fetchZones, fetchCameras } from '../../api/devices'
import { fetchDashboardMetrics, type DashboardMetrics } from '../../api/dashboard'
import { fetchAccidents, type StoredAccident } from '../../api/accidents'
import { timeAgo, vehicleTitle } from '../../components/detection/AccidentDisplay'
import type { ApiCamera, ApiZone } from '../../types/device'

/* ── Semantic palette ────────────────────────────────────────────────────
   Teal is the one accent colour (identity + interaction). Grays carry
   structure and text. Green / amber / red are reserved for status meaning
   only — never used decoratively. Mirrors pages/reports/lib/palette.ts. */
const GOOD   = '#059669'
const WARN   = '#F59E0B'
const BAD    = '#EF4444'

/* ── Types ───────────────────────────────────────────────────────────── */
type Tab = 'profile' | 'preferences' | 'security' | 'workspace'

/* ── Card header ─────────────────────────────────────────────────────── */
const CardHead = ({
  title, subtitle, trailing,
}: { title: string; subtitle?: string; trailing?: ReactNode }) => (
  <div className="mb-4 flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
    {trailing && <div className="shrink-0">{trailing}</div>}
  </div>
)

/* ── Toggle switch ───────────────────────────────────────────────────── */
const Toggle = ({ on, onToggle }: { on: boolean; onToggle: () => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    onClick={onToggle}
    className={`relative inline-flex h-5 w-9 rounded-full transition-colors duration-200 shrink-0 ${
      on ? 'bg-[#008080]' : 'bg-gray-200'
    }`}
  >
    <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
      on ? 'translate-x-4' : 'translate-x-0'
    }`} />
  </button>
)

/* ── Info row ────────────────────────────────────────────────────────── */
const InfoRow = ({
  icon, label, value,
}: {
  icon: React.ReactNode; label: string; value: string
}) => (
  <div className="flex items-center gap-4 py-3.5 border-b border-gray-50 last:border-0">
    <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center shrink-0 text-gray-400">
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
      <p className="text-sm text-gray-800 font-medium tabular-nums">{value}</p>
    </div>
  </div>
)

/* ── Pref row ────────────────────────────────────────────────────────── */
const PrefRow = ({
  label, description, checked, onToggle,
}: {
  label: string; description: string; checked: boolean; onToggle: () => void
}) => (
  <div className="flex items-center justify-between py-3.5 border-b border-gray-50 last:border-0">
    <div className="flex-1 min-w-0 pr-6">
      <p className="text-sm font-medium text-gray-800">{label}</p>
      <p className="text-[11px] text-gray-400 mt-px leading-relaxed">{description}</p>
    </div>
    <Toggle on={checked} onToggle={onToggle} />
  </div>
)

/* ── Stat tile — KPI-tile pattern shared with Reports & Analytics ──────── */
const StatTile = ({
  label, value, note, valueColor, delay,
}: {
  label: string; value: string; note: string; valueColor?: string; delay: number
}) => (
  <Card padded={false} className={`p-4 sm:p-5 card-enter anim-delay-${delay} ![animation-fill-mode:backwards]`}>
    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{label}</span>
    <p className="mt-2 text-3xl font-semibold leading-none tracking-tight tabular-nums" style={{ color: valueColor ?? '#111827' }}>
      {value}
    </p>
    <p className="mt-2 text-xs text-gray-500">{note}</p>
  </Card>
)

/* ── Empty / not-implemented states ─────────────────────────────────────── */
const EmptyNote = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-gray-400 py-2">{children}</p>
)

const NotImplementedCard = ({
  icon, title, message,
}: {
  icon: ReactNode; title: string; message: string
}) => (
  <Card className="p-10 flex flex-col items-center text-center card-enter">
    <div className="w-11 h-11 rounded-full bg-gray-50 text-gray-300 flex items-center justify-center mb-4">
      {icon}
    </div>
    <p className="text-sm font-semibold text-gray-700 mb-1.5">{title}</p>
    <p className="text-xs text-gray-400 max-w-sm leading-relaxed">{message}</p>
  </Card>
)

/* ── Activity row (real accident events) ─────────────────────────────── */
const ActivityRow = ({ acc }: { acc: StoredAccident }) => (
  <div className="flex items-start gap-3 py-3.5 border-b border-gray-50 last:border-0">
    <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-gray-50 text-gray-400">
      <ReportProblemOutlined style={{ fontSize: 13 }} />
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-medium text-gray-800 capitalize">{vehicleTitle(acc)}</p>
        <StatusBadge status={acc.status} />
      </div>
      <p className="text-[11px] text-gray-400 mt-0.5">
        {acc.camera_id}{acc.zone_name ? ` · ${acc.zone_name}` : ''}
      </p>
    </div>
    <span className="text-[10px] text-gray-300 shrink-0 mt-0.5 tabular-nums">{timeAgo(acc.detected_at)}</span>
  </div>
)

/* ── Zone coverage row — colour is status (fill %), never decoration ───── */
const ZoneRow = ({ zone, online, total }: { zone: ApiZone; online: number; total: number }) => {
  const pct   = total > 0 ? Math.round((online / total) * 100) : 0
  const color = total === 0 ? '#D1D5DB' : pct === 100 ? GOOD : pct > 0 ? WARN : BAD
  return (
    <div className="py-2.5 border-b border-gray-50 last:border-0">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-gray-700">{zone.name}</span>
        <span className="text-[10px] text-gray-400 tabular-nums">{online}/{total} online</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════════════ */
/* ── Main page ─────────────────────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════════════════ */

export const ProfilePage = () => {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<Tab>('profile')
  const [prefs, setPrefs] = useState({
    incidentAlerts: true,
    cameraAlerts:   false,
    dailySummary:   true,
    loginAlerts:    true,
  })
  const toggle = (k: keyof typeof prefs) =>
    setPrefs(p => ({ ...p, [k]: !p[k] }))

  const [zones, setZones]     = useState<ApiZone[]>([])
  const [cameras, setCameras] = useState<ApiCamera[]>([])
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [recent, setRecent]   = useState<StoredAccident[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchZones(), fetchCameras(), fetchDashboardMetrics(), fetchAccidents({ limit: 5 })])
      .then(([z, c, m, a]) => {
        if (cancelled) return
        setZones(z)
        setCameras(c)
        setMetrics(m)
        setRecent(a)
      })
      .catch(() => { /* tiles below fall back to their own real zero/empty state */ })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const camerasOnline  = cameras.filter((c) => c.status === 'online').length
  const camerasTotal   = cameras.length
  const camerasOffline = camerasTotal - camerasOnline
  const activeAlerts   = metrics?.activeAccidents ?? 0
  const hasReviewed    = (metrics?.detectionEvents ?? 0) > 0
  const accuracyPct    = hasReviewed ? parseFloat(metrics?.detectionAccuracy ?? '0') : null

  const TABS: { value: Tab; label: string }[] = [
    { value: 'profile',     label: 'Profile'     },
    { value: 'preferences', label: 'Preferences' },
    { value: 'security',    label: 'Security'    },
    { value: 'workspace',   label: 'Workspace'   },
  ]

  return (
    <div className="fixed top-[calc(4rem_+_env(safe-area-inset-top))] left-0 right-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))] px-4 pt-3 flex flex-col overflow-hidden card-enter anim-delay-0 lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem] lg:px-0 lg:pt-0">
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal pb-4 pr-0.5">
        <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">

          {/* ── Header card — flat, single accent, no decoration ───────── */}
          <Card className="p-4 sm:p-6 card-enter">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#2B2B2B] flex items-center justify-center shrink-0">
                <img src="/logo_white.png" alt="Visionix" className="w-8 h-8 object-contain" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-semibold text-gray-900 tracking-tight">
                  Visionix Surveillance System
                </h1>
                <div className="flex items-center gap-2 flex-wrap mt-1.5">
                  <span className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
                    Public Safety Monitoring
                  </span>
                  <span className="text-[11px] font-medium text-gray-500 bg-gray-50 px-2 py-0.5 rounded-full">
                    Hagonoy, Bulacan
                  </span>
                
                  {user && (
                    <span className="text-[11px] font-medium text-gray-500">
                      Signed in as {user.email} · {user.role === 'admin' ? 'Administrator' : 'Emergency Responder'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <p className="text-sm text-gray-500 leading-relaxed mt-4 max-w-2xl">
              Monitoring the Hagonoy Municipal CCTV network: {loading ? '…' : `${zones.length} zone${zones.length === 1 ? '' : 's'}`} configured
              with {loading ? '…' : `${camerasOnline}/${camerasTotal}`} cameras currently online. Real-time incident
              detection is powered by the Visionix on-device vehicle and person detector.
            </p>
          </Card>

          {/* ── Stats row — every real number the page has, at a glance ─── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <StatTile
              delay={0}
              label="Total incidents"
              value={loading ? '—' : String(metrics?.detectionEvents ?? 0)}
              note="All-time AI detections"
            />
            <StatTile
              delay={1}
              label="Cameras online"
              value={loading ? '—' : `${camerasOnline}/${camerasTotal}`}
              note={loading ? '' : camerasTotal === 0 ? 'No cameras registered' : camerasOffline > 0 ? `${camerasOffline} offline` : 'All cameras online'}
              valueColor={loading || camerasTotal === 0 ? undefined : camerasOffline > 0 ? WARN : GOOD}
            />
            <StatTile
              delay={2}
              label="Active alerts"
              value={loading ? '—' : String(activeAlerts)}
              note={loading ? '' : activeAlerts > 0 ? 'Awaiting review' : 'Nothing pending'}
              valueColor={loading ? undefined : activeAlerts > 0 ? BAD : GOOD}
            />
            <StatTile
              delay={3}
              label="Zones configured"
              value={loading ? '—' : String(zones.length)}
              note={loading ? '' : zones.length === 0 ? 'None configured yet' : `${camerasTotal} camera${camerasTotal === 1 ? '' : 's'} assigned`}
            />
            <div className="col-span-2 sm:col-span-1">
              <StatTile
                delay={4}
                label="Detection accuracy"
                value={loading ? '—' : accuracyPct === null ? '—' : `${accuracyPct.toFixed(0)}%`}
                note={loading ? '' : hasReviewed ? 'Of human-reviewed events' : 'No reviewed events yet'}
                valueColor={loading || accuracyPct === null ? undefined : accuracyPct >= 80 ? GOOD : accuracyPct >= 50 ? WARN : BAD}
              />
            </div>
          </div>

          {/* ── Tab switcher ─────────────────────────────────────────── */}
          <SegmentedControl
            options={TABS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Profile section"
          />

          {/* ── Tab: Profile ─────────────────────────────────────────── */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4">
              {/* Left col — 2/3: the one activity feed, given room to breathe */}
              <div className="lg:col-span-2">
                <Card className="p-4 sm:p-6 card-enter anim-delay-0 h-full">
                  <CardHead title="Recent incident activity" subtitle="Most recently detected events" />
                  {loading ? (
                    <EmptyNote>Loading…</EmptyNote>
                  ) : recent.length === 0 ? (
                    <EmptyNote>No incidents recorded yet.</EmptyNote>
                  ) : (
                    recent.map((acc) => <ActivityRow key={acc.id} acc={acc} />)
                  )}
                </Card>
              </div>

              {/* Right col — 1/3: coverage, the one thing the stats row doesn't break down */}
              <div className="space-y-3 sm:space-y-4">
                <Card className="p-4 sm:p-6 card-enter anim-delay-1">
                  <CardHead title="Assigned zones" subtitle="Live monitoring coverage" />
                  {loading ? (
                    <EmptyNote>Loading…</EmptyNote>
                  ) : zones.length === 0 ? (
                    <EmptyNote>No zones configured. A zone is created the next time a camera is added.</EmptyNote>
                  ) : (
                    zones.map((z) => {
                      const zoneCams = cameras.filter((c) => c.zone_name === z.name)
                      const online   = zoneCams.filter((c) => c.status === 'online').length
                      return <ZoneRow key={z.id} zone={z} online={online} total={z.camera_count} />
                    })
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* ── Tab: Preferences ─────────────────────────────────────── */}
          {activeTab === 'preferences' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4">
              <div className="lg:col-span-2 space-y-3 sm:space-y-4">
                <Card className="p-4 sm:p-6 card-enter anim-delay-0">
                  <CardHead title="Notifications" subtitle="Control how and when you receive alerts" />
                  <PrefRow label="Incident alerts"   description="Get notified immediately when a critical incident is detected" checked={prefs.incidentAlerts}  onToggle={() => toggle('incidentAlerts')}  />
                  <PrefRow label="Camera alerts"     description="Notify when cameras go offline or enter degraded state"      checked={prefs.cameraAlerts}    onToggle={() => toggle('cameraAlerts')}    />
                  <PrefRow label="Daily summary"     description="Receive a morning briefing of overnight incidents at 7 AM"  checked={prefs.dailySummary}    onToggle={() => toggle('dailySummary')}    />
                  <PrefRow label="Login alerts"      description="Notify when a new login is detected on your account"        checked={prefs.loginAlerts}     onToggle={() => toggle('loginAlerts')}     />
                </Card>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <Card className="p-4 sm:p-6 card-enter anim-delay-1">
                  <CardHead title="Display" subtitle="Visual preferences" />
                  <div className="space-y-3">
                    {['Light', 'System', 'Dark'].map((theme) => (
                      <label key={theme} className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                          theme === 'Light'
                            ? 'border-[#008080] bg-[#008080]'
                            : 'border-gray-300 group-hover:border-gray-400'
                        }`}>
                          {theme === 'Light' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <span className="text-sm text-gray-700">{theme}</span>
                      </label>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* ── Tab: Security ─────────────────────────────────────────── */}
          {activeTab === 'security' && (
            <NotImplementedCard
              icon={<LockOutlined style={{ fontSize: 20 }} />}
              title="Account security is not yet available"
              message="This deployment does not have user authentication or session management implemented. Login history, two-factor authentication, and active sessions will appear here once an auth system is added to the backend."
            />
          )}

          {/* ── Tab: Workspace ────────────────────────────────────────── */}
          {activeTab === 'workspace' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4">
              <div className="lg:col-span-2 space-y-3 sm:space-y-4">
                <Card className="p-4 sm:p-6 card-enter anim-delay-0">
                  <CardHead title="Deployment" subtitle="Hagonoy Municipal Hall — Visionix Platform" />
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl mb-2">
                    <div className="w-11 h-11 rounded-xl bg-[#2B2B2B] flex items-center justify-center shrink-0">
                      <img src="/logo_white.png" alt="Visionix" className="w-6 h-6 object-contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">Hagonoy Municipal Hall</p>
                      <p className="text-xs text-gray-500">Hagonoy, Bulacan · Public Safety Division</p>
                    </div>
                  </div>

                  <InfoRow icon={<VideocamOutlined style={{ fontSize: 16 }} />}   label="Cameras"     value={loading ? '—' : `${camerasTotal} total · ${camerasOnline} online`} />
                  <InfoRow icon={<LocationOnOutlined style={{ fontSize: 16 }} />} label="Zones"       value={loading ? '—' : String(zones.length)} />
                  <InfoRow icon={<LanguageOutlined style={{ fontSize: 16 }} />}   label="Data region" value="Southeast Asia (AWS ap-southeast-1)" />
                </Card>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <NotImplementedCard
                  icon={<InfoOutlined style={{ fontSize: 20 }} />}
                  title="No billing or team system"
                  message="This is a single-tenant municipal deployment. Plans, team management, and third-party integrations are not part of the current system."
                />
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default ProfilePage
