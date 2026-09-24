import { useState } from 'react'
import {
  EditOutlined,
  VideocamOutlined,
  ReportProblemOutlined,
  NotificationsOutlined,
  CalendarTodayOutlined,
  LockOutlined,
  DevicesOutlined,
  LanguageOutlined,
  TuneOutlined,
  GroupOutlined,
  StorageOutlined,
  CheckCircleOutlined,
  EmailOutlined,
  PhoneOutlined,
  BadgeOutlined,
  LocationOnOutlined,
} from '@mui/icons-material'

/* ── Types ───────────────────────────────────────────────────────────── */
type Tab = 'profile' | 'preferences' | 'security' | 'workspace'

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

/* ── Section card wrapper ────────────────────────────────────────────── */
const Card = ({
  title, subtitle, action, children,
}: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode
}) => (
  <div className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
    <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
      <div>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
    <div className="p-6">{children}</div>
  </div>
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
      <p className="text-sm text-gray-800 font-medium">{value}</p>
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

/* ── Stat card ───────────────────────────────────────────────────────── */
const StatCard = ({
  icon, label, value, iconBg, valColor,
}: {
  icon: React.ReactNode; label: string; value: string; iconBg: string; valColor: string
}) => (
  <div className="bg-white rounded-2xl px-5 py-4 shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.04)] flex items-center gap-4">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
      {icon}
    </div>
    <div>
      <p className={`text-2xl font-bold leading-none mb-0.5 ${valColor}`}>{value}</p>
      <p className="text-[11px] text-gray-400">{label}</p>
    </div>
  </div>
)

/* ── Session row ─────────────────────────────────────────────────────── */
const SessionRow = ({
  device, location, time, current,
}: {
  device: string; location: string; time: string; current?: boolean
}) => (
  <div className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0">
    <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center shrink-0">
      <DevicesOutlined style={{ fontSize: 16 }} className="text-gray-400" />
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2">
        <p className="text-sm font-medium text-gray-800">{device}</p>
        {current && (
          <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-px rounded-full">
            This session
          </span>
        )}
      </div>
      <p className="text-[11px] text-gray-400">{location} · {time}</p>
    </div>
    {!current && (
      <button className="text-[11px] font-semibold text-red-400 hover:text-red-600 transition-colors">
        Revoke
      </button>
    )}
  </div>
)

/* ── Activity item ───────────────────────────────────────────────────── */
const ActivityItem = ({
  icon, action, detail, time, iconBg, iconColor,
}: {
  icon: React.ReactNode; action: string; detail: string; time: string; iconBg: string; iconColor: string
}) => (
  <div className="flex items-start gap-3 py-3.5 border-b border-gray-50 last:border-0">
    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconBg}`}>
      <span className={iconColor}>{icon}</span>
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-gray-800">{action}</p>
      <p className="text-[11px] text-gray-400 mt-px">{detail}</p>
    </div>
    <span className="text-[10px] text-gray-300 shrink-0 mt-0.5">{time}</span>
  </div>
)

/* ══════════════════════════════════════════════════════════════════════ */
/* ── Main page ─────────────────────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════════════════ */

export const ProfilePage = () => {
  const [activeTab, setActiveTab] = useState<Tab>('profile')
  const [prefs, setPrefs] = useState({
    autoSuggestions: true,
    incidentAlerts:  true,
    cameraAlerts:    false,
    dailySummary:    true,
    voiceInput:      false,
    twoFactor:       true,
    loginAlerts:     true,
    publicProfile:   false,
  })
  const toggle = (k: keyof typeof prefs) =>
    setPrefs(p => ({ ...p, [k]: !p[k] }))

  const TABS: { id: Tab; label: string }[] = [
    { id: 'profile',     label: 'Profile'     },
    { id: 'preferences', label: 'Preferences' },
    { id: 'security',    label: 'Security'    },
    { id: 'workspace',   label: 'Workspace'   },
  ]

  return (
    <div className="fixed top-[6rem] left-[5rem] right-[1rem] bottom-[1rem] flex flex-col overflow-hidden card-enter anim-delay-0">
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal pb-4 pr-0.5">
        <div className="max-w-5xl mx-auto space-y-4">

          {/* ── Profile header card ───────────────────────────────────── */}
          <div className="bg-white rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            {/* Cover */}
            <div className="h-28 bg-gradient-to-br from-[#008080] via-[#009999] to-[#004d4d] relative">
              <div className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.15) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />
            </div>

            {/* Avatar + info */}
            <div className="px-8 pb-6">
              <div className="flex items-end justify-between -mt-10 mb-5">
                {/* Avatar */}
                <div className="relative">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#008080] to-[#005f5f]
                    border-4 border-white shadow-[0_4px_16px_rgba(0,128,128,0.25)]
                    flex items-center justify-center">
                    <span className="text-white text-2xl font-bold">JD</span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-400 rounded-full border-2 border-white" />
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600
                    bg-gray-50 hover:bg-gray-100 rounded-xl border border-gray-100
                    shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-all">
                    <EditOutlined style={{ fontSize: 15 }} />
                    Edit Profile
                  </button>
                </div>
              </div>

              {/* Name + meta */}
              <div className="mb-3">
                <h1 className="text-xl font-bold text-gray-900 tracking-tight mb-1.5">
                  Juan Dela Cruz
                </h1>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[#008080] text-xs font-semibold bg-[#008080]/10 border border-[#008080]/15 px-2.5 py-1 rounded-full">
                    Surveillance Officer
                  </span>
                  <span className="text-gray-400 text-xs bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full">
                    Hagonoy, Bulacan
                  </span>
                  <span className="text-gray-400 text-xs">juan@resq.ph</span>
                </div>
              </div>

              {/* Bio */}
              <p className="text-sm text-gray-500 leading-relaxed max-w-2xl">
                Surveillance operator at Hagonoy Municipal Hall. Monitoring CCTV infrastructure across
                4 zones with 17 active cameras. Responsible for real-time incident detection and
                emergency response coordination using the Visionix AI system.
              </p>
            </div>
          </div>

          {/* ── Stats row ─────────────────────────────────────────────── */}
          <div className="grid grid-cols-4 gap-3">
            <StatCard
              icon={<ReportProblemOutlined style={{ fontSize: 18 }} />}
              label="Incidents Monitored"
              value="247"
              iconBg="bg-red-50 text-red-400"
              valColor="text-gray-900"
            />
            <StatCard
              icon={<VideocamOutlined style={{ fontSize: 18 }} />}
              label="Cameras Managed"
              value="17"
              iconBg="bg-[#008080]/10 text-[#008080]"
              valColor="text-gray-900"
            />
            <StatCard
              icon={<NotificationsOutlined style={{ fontSize: 18 }} />}
              label="Alerts Handled"
              value="89"
              iconBg="bg-amber-50 text-amber-500"
              valColor="text-gray-900"
            />
            <StatCard
              icon={<CalendarTodayOutlined style={{ fontSize: 18 }} />}
              label="Days Active"
              value="142"
              iconBg="bg-indigo-50 text-indigo-400"
              valColor="text-gray-900"
            />
          </div>

          {/* ── Tab bar ───────────────────────────────────────────────── */}
          <div className="flex items-center gap-1 bg-white rounded-2xl p-1.5
            shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.04)]">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 ${
                  activeTab === id
                    ? 'bg-[#008080] text-white shadow-[0_2px_8px_rgba(0,128,128,0.25)]'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ── Tab: Profile ─────────────────────────────────────────── */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-3 gap-4">
              {/* Left col — 2/3 */}
              <div className="col-span-2 space-y-4">
                <Card
                  title="Account Information"
                  subtitle="Personal details and contact info"
                  action={
                    <button className="text-xs font-semibold text-[#008080] hover:text-[#006666] transition-colors">
                      Edit all
                    </button>
                  }
                >
                  <InfoRow icon={<BadgeOutlined style={{ fontSize: 16 }} />}      label="Full Name"   value="Juan Dela Cruz"         />
                  <InfoRow icon={<EmailOutlined style={{ fontSize: 16 }} />}       label="Email"       value="juan@resq.ph"            />
                  <InfoRow icon={<PhoneOutlined style={{ fontSize: 16 }} />}       label="Phone"       value="+63 912 345 6789"        />
                  <InfoRow icon={<BadgeOutlined style={{ fontSize: 16 }} />}       label="Role"        value="Surveillance Officer"    />
                  <InfoRow icon={<GroupOutlined style={{ fontSize: 16 }} />}       label="Department"  value="Public Safety Office"   />
                  <InfoRow icon={<LocationOnOutlined style={{ fontSize: 16 }} />}  label="Location"    value="Hagonoy, Bulacan, PH"   />
                </Card>

                <Card title="Recent Activity" subtitle="Your last interactions with the system">
                  <ActivityItem
                    icon={<ReportProblemOutlined style={{ fontSize: 13 }} />}
                    action="Incident report reviewed"
                    detail="INC001 — Vehicle Collision · Purok 1"
                    time="2h ago"
                    iconBg="bg-red-50"
                    iconColor="text-red-400"
                  />
                  <ActivityItem
                    icon={<VideocamOutlined style={{ fontSize: 13 }} />}
                    action="Camera status updated"
                    detail="CCTV07 came back online"
                    time="5h ago"
                    iconBg="bg-emerald-50"
                    iconColor="text-emerald-500"
                  />
                  <ActivityItem
                    icon={<NotificationsOutlined style={{ fontSize: 13 }} />}
                    action="Alert acknowledged"
                    detail="INC004 — Road Obstruction · Purok 1"
                    time="1d ago"
                    iconBg="bg-amber-50"
                    iconColor="text-amber-500"
                  />
                  <ActivityItem
                    icon={<CheckCircleOutlined style={{ fontSize: 13 }} />}
                    action="System health check"
                    detail="Full diagnostic completed · 98.4% accuracy"
                    time="2d ago"
                    iconBg="bg-[#008080]/10"
                    iconColor="text-[#008080]"
                  />
                  <ActivityItem
                    icon={<LocationOnOutlined style={{ fontSize: 13 }} />}
                    action="Zone coverage reviewed"
                    detail="Purok 4 — Coverage analysis report"
                    time="3d ago"
                    iconBg="bg-indigo-50"
                    iconColor="text-indigo-400"
                  />
                </Card>
              </div>

              {/* Right col — 1/3 */}
              <div className="space-y-4">
                <Card title="AI Agent" subtitle="ResCute Intelligence Engine">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#008080]/10 border border-[#008080]/15 flex items-center justify-center">
                      <img src="/rescute.png" alt="ResCute" className="w-7 h-7 object-contain" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">ResCute</p>
                      <p className="text-[10px] text-gray-400">v1.0 · Always on</p>
                    </div>
                    <span className="ml-auto flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-px rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Online
                    </span>
                  </div>
                  {[
                    { label: 'Total queries',     value: '1,204' },
                    { label: 'Avg response',      value: '1.4s'  },
                    { label: 'Accuracy rate',     value: '98.4%' },
                    { label: 'Last interaction',  value: '2h ago' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                      <span className="text-xs text-gray-500">{label}</span>
                      <span className="text-xs font-semibold text-gray-800 font-mono">{value}</span>
                    </div>
                  ))}
                </Card>

                <Card title="Assigned Zones" subtitle="Your monitoring coverage">
                  {[
                    { name: 'Purok 1', cams: 7, active: 5 },
                    { name: 'Purok 2', cams: 4, active: 3 },
                    { name: 'Purok 3', cams: 2, active: 2 },
                    { name: 'Purok 4', cams: 4, active: 2 },
                  ].map((z) => {
                    const pct = Math.round((z.active / z.cams) * 100)
                    return (
                      <div key={z.name} className="py-2.5 border-b border-gray-50 last:border-0">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-gray-700">{z.name}</span>
                          <span className="text-[10px] text-gray-400">{z.active}/{z.cams} online</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${pct === 100 ? 'bg-emerald-400' : pct >= 70 ? 'bg-[#008080]' : 'bg-red-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </Card>
              </div>
            </div>
          )}

          {/* ── Tab: Preferences ─────────────────────────────────────── */}
          {activeTab === 'preferences' && (
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-4">
                <Card title="Notifications" subtitle="Control how and when you receive alerts">
                  <PrefRow label="Incident Alerts"   description="Get notified immediately when a critical incident is detected" checked={prefs.incidentAlerts}  onToggle={() => toggle('incidentAlerts')}  />
                  <PrefRow label="Camera Alerts"     description="Notify when cameras go offline or enter degraded state"      checked={prefs.cameraAlerts}    onToggle={() => toggle('cameraAlerts')}    />
                  <PrefRow label="Daily Summary"     description="Receive a morning briefing from ResCute every day at 7 AM"  checked={prefs.dailySummary}    onToggle={() => toggle('dailySummary')}    />
                  <PrefRow label="Login Alerts"      description="Notify when a new login is detected on your account"        checked={prefs.loginAlerts}     onToggle={() => toggle('loginAlerts')}     />
                </Card>

                <Card title="AI Agent Behavior" subtitle="Personalize how ResCute interacts with you">
                  <PrefRow label="Auto-Suggestions"  description="ResCute proactively surfaces insights without being asked"   checked={prefs.autoSuggestions} onToggle={() => toggle('autoSuggestions')} />
                  <PrefRow label="Voice Input"       description="Allow microphone access for voice-to-text queries"          checked={prefs.voiceInput}      onToggle={() => toggle('voiceInput')}      />

                  {/* Language select */}
                  <div className="pt-3.5 border-b border-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center">
                          <LanguageOutlined style={{ fontSize: 16 }} className="text-gray-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">Response Language</p>
                          <p className="text-[11px] text-gray-400">Language used by ResCute in responses</p>
                        </div>
                      </div>
                      <select className="text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-lg px-3 py-1.5 outline-none focus:border-[#008080]/40 transition-colors">
                        <option>English</option>
                        <option>Filipino</option>
                      </select>
                    </div>
                  </div>

                  {/* Style select */}
                  <div className="pt-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center">
                          <TuneOutlined style={{ fontSize: 16 }} className="text-gray-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">Response Style</p>
                          <p className="text-[11px] text-gray-400">How detailed AI responses should be</p>
                        </div>
                      </div>
                      <select className="text-sm text-gray-700 bg-gray-50 border border-gray-100 rounded-lg px-3 py-1.5 outline-none focus:border-[#008080]/40 transition-colors">
                        <option>Detailed</option>
                        <option>Concise</option>
                        <option>Minimal</option>
                      </select>
                    </div>
                  </div>
                </Card>
              </div>

              <div className="space-y-4">
                <Card title="Privacy" subtitle="Control your data and visibility">
                  <PrefRow label="Public Profile"  description="Allow other system users to view your profile" checked={prefs.publicProfile} onToggle={() => toggle('publicProfile')} />
                </Card>

                <Card title="Display" subtitle="Visual preferences">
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
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-4">
                <Card title="Password & Authentication" subtitle="Manage your login credentials">
                  <div className="flex items-center justify-between py-3.5 border-b border-gray-50">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center">
                        <LockOutlined style={{ fontSize: 16 }} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-800">Password</p>
                        <p className="text-[11px] text-gray-400">Last changed 30 days ago</p>
                      </div>
                    </div>
                    <button className="text-xs font-semibold text-[#008080] hover:text-[#006666] transition-colors px-3 py-1.5 bg-[#008080]/08 rounded-lg">
                      Change
                    </button>
                  </div>
                  <div className="py-3.5">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
                          <CheckCircleOutlined style={{ fontSize: 16 }} className="text-emerald-500" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">Two-Factor Authentication</p>
                          <p className="text-[11px] text-gray-400">Add an extra layer of security to your account</p>
                        </div>
                      </div>
                      <Toggle on={prefs.twoFactor} onToggle={() => toggle('twoFactor')} />
                    </div>
                  </div>
                </Card>

                <Card
                  title="Active Sessions"
                  subtitle="Devices currently signed in to your account"
                  action={
                    <button className="text-xs font-semibold text-red-400 hover:text-red-600 transition-colors">
                      Revoke all
                    </button>
                  }
                >
                  <SessionRow device="Chrome · Windows 10"   location="Hagonoy, Bulacan" time="Active now"  current />
                  <SessionRow device="Safari · iPhone 15"    location="Malolos, Bulacan"  time="2h ago"              />
                  <SessionRow device="Firefox · Macbook Pro" location="Manila, NCR"       time="3d ago"              />
                </Card>
              </div>

              <div className="space-y-4">
                <Card title="Security Score" subtitle="How secure is your account?">
                  <div className="flex flex-col items-center py-2">
                    <div className="relative mb-4">
                      <svg width="96" height="96" viewBox="0 0 96 96">
                        <circle cx="48" cy="48" r="38" fill="none" stroke="#f3f4f6" strokeWidth="7" />
                        <circle cx="48" cy="48" r="38" fill="none"
                          stroke="url(#secGrad)" strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 38 * 0.82} ${2 * Math.PI * 38 * 0.18}`}
                          transform="rotate(-90 48 48)"
                        />
                        <defs>
                          <linearGradient id="secGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%"   stopColor="#00b3b3" />
                            <stop offset="100%" stopColor="#008080" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold text-gray-900">82</span>
                        <span className="text-[9px] text-gray-400 font-medium">/ 100</span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#008080] bg-[#008080]/10 px-3 py-1 rounded-full mb-4">
                      Good
                    </span>
                    <div className="w-full space-y-2">
                      {[
                        { label: 'Strong password',  done: true  },
                        { label: '2FA enabled',      done: prefs.twoFactor },
                        { label: 'Login alerts',     done: prefs.loginAlerts },
                        { label: 'Recovery email',   done: false },
                      ].map(({ label, done }) => (
                        <div key={label} className="flex items-center gap-2">
                          <div className={`w-4 h-4 rounded-full flex items-center justify-center ${done ? 'bg-emerald-100' : 'bg-gray-100'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${done ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                          </div>
                          <span className={`text-xs ${done ? 'text-gray-700' : 'text-gray-400'}`}>{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* ── Tab: Workspace ────────────────────────────────────────── */}
          {activeTab === 'workspace' && (
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-4">
                <Card title="Workspace" subtitle="Hagonoy Municipal Hall — Visionix Platform">
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100 mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-[#008080] flex items-center justify-center shrink-0">
                      <span className="text-white text-lg font-bold">H</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900">Hagonoy Municipal Hall</p>
                      <p className="text-xs text-gray-500">Hagonoy, Bulacan · Public Safety Division</p>
                    </div>
                    <span className="text-[10px] font-bold text-[#008080] bg-[#008080]/10 border border-[#008080]/20 px-2.5 py-1 rounded-full">
                      Professional
                    </span>
                  </div>

                  {[
                    { label: 'Plan',         value: 'Professional',     icon: <CheckCircleOutlined style={{ fontSize: 16 }} /> },
                    { label: 'Team Members', value: '8 active users',   icon: <GroupOutlined style={{ fontSize: 16 }} />       },
                    { label: 'Camera Limit', value: '17 / 50 cameras',  icon: <VideocamOutlined style={{ fontSize: 16 }} />    },
                    { label: 'Data Region',  value: 'Southeast Asia',   icon: <LanguageOutlined style={{ fontSize: 16 }} />    },
                  ].map(({ label, value, icon }) => (
                    <div key={label} className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0">
                      <div className="w-8 h-8 rounded-xl bg-gray-50 text-gray-400 flex items-center justify-center shrink-0">
                        {icon}
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">{label}</p>
                        <p className="text-sm font-medium text-gray-800 mt-0.5">{value}</p>
                      </div>
                    </div>
                  ))}
                </Card>

                <Card title="Connected Integrations" subtitle="Systems linked to your Visionix account">
                  {[
                    { name: 'CCTV Camera Network', detail: '17 cameras · 4 zones', connected: true,  icon: <VideocamOutlined style={{ fontSize: 16 }} />     },
                    { name: 'Emergency Dispatch',  detail: 'Hagonoy Police · BFP',  connected: true,  icon: <CheckCircleOutlined style={{ fontSize: 16 }} />  },
                    { name: 'GPS Responder Feeds', detail: '3 active responders',   connected: true,  icon: <LocationOnOutlined style={{ fontSize: 16 }} />   },
                    { name: 'SMS Alert Gateway',   detail: 'Globe Telecom API',     connected: false, icon: <PhoneOutlined style={{ fontSize: 16 }} />        },
                  ].map(({ name, detail, connected, icon }) => (
                    <div key={name} className="flex items-center gap-3 py-3.5 border-b border-gray-50 last:border-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        connected ? 'bg-[#008080]/10 text-[#008080]' : 'bg-gray-50 text-gray-300'
                      }`}>
                        {icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">{name}</p>
                        <p className="text-[11px] text-gray-400">{detail}</p>
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${
                        connected
                          ? 'text-emerald-600 bg-emerald-50 border border-emerald-100'
                          : 'text-gray-400 bg-gray-50 border border-gray-100'
                      }`}>
                        {connected ? 'Connected' : 'Disconnected'}
                      </span>
                    </div>
                  ))}
                </Card>
              </div>

              <div className="space-y-4">
                <Card title="Storage Usage" subtitle="Visionix media and data">
                  <div className="mb-5">
                    <div className="flex items-end gap-1 mb-2">
                      <span className="text-3xl font-bold text-gray-900">62</span>
                      <span className="text-sm text-gray-400 mb-1">%</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1.5">
                      <div className="h-full w-[62%] bg-gradient-to-r from-[#008080] to-[#00b3b3] rounded-full" />
                    </div>
                    <p className="text-[11px] text-gray-400">31 GB of 50 GB used</p>
                  </div>
                  {[
                    { label: 'Video Clips',   size: '18.2 GB', bar: 'w-[58%]', color: 'bg-[#008080]'    },
                    { label: 'System Logs',   size: '7.4 GB',  bar: 'w-[24%]', color: 'bg-indigo-400'   },
                    { label: 'AI Data',       size: '3.8 GB',  bar: 'w-[12%]', color: 'bg-amber-400'    },
                    { label: 'Other',         size: '1.6 GB',  bar: 'w-[5%]',  color: 'bg-gray-300'     },
                  ].map(({ label, size, bar, color }) => (
                    <div key={label} className="mb-3 last:mb-0">
                      <div className="flex justify-between mb-1">
                        <span className="text-xs text-gray-500">{label}</span>
                        <span className="text-xs font-semibold text-gray-700">{size}</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${color} ${bar}`} />
                      </div>
                    </div>
                  ))}
                </Card>

                <Card title="Plan Features" subtitle="What's included">
                  {[
                    'Up to 50 cameras',
                    'AI incident detection',
                    'Real-time alerts',
                    'Video clip storage',
                    'Analytics & reports',
                    'Multi-zone support',
                    '8 team members',
                  ].map((feature) => (
                    <div key={feature} className="flex items-center gap-2.5 py-2 border-b border-gray-50 last:border-0">
                      <CheckCircleOutlined style={{ fontSize: 14 }} className="text-emerald-400 shrink-0" />
                      <span className="text-xs text-gray-700">{feature}</span>
                    </div>
                  ))}
                </Card>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default ProfilePage
