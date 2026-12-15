import {
  GridViewOutlined, GridView,
  VideocamOutlined, Videocam,
  AnalyticsOutlined, Analytics,
  InfoOutlined, Info,
  LogoutOutlined, Logout,
  WarningAmberOutlined, WarningAmber,
  OndemandVideoOutlined, OndemandVideo,
} from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useConfirmedCount, useRecentAccidents } from '../../contexts/DetectionContext'

const coreNavItems = [
  { id: 'dashboard',  label: 'Dashboard',  iconOutline: GridViewOutlined,       iconFilled: GridView,       route: '/dashboard'  },
  { id: 'monitoring', label: 'Monitoring',  iconOutline: VideocamOutlined,       iconFilled: Videocam,       route: '/monitoring' },
  { id: 'reports',    label: 'Reports',     iconOutline: AnalyticsOutlined,      iconFilled: Analytics,      route: '/reports'    },
  { id: 'alerts',     label: 'Alerts',      iconOutline: WarningAmberOutlined,   iconFilled: WarningAmber,   route: '/alerts'     },
  { id: 'clips',      label: 'Clips',       iconOutline: OndemandVideoOutlined,  iconFilled: OndemandVideo,  route: '/clips'      },
]

const bottomNavItems = [
  { id: 'about',  label: 'About',  iconOutline: InfoOutlined,   iconFilled: Info,   route: '/about'  },
  { id: 'logout', label: 'Logout', iconOutline: LogoutOutlined, iconFilled: Logout, route: '/logout' },
]

// ── badge counts ──────────────────────────────────────────────────────────────

const useBadges = () => {
  const { count: confirmedCount } = useConfirmedCount()
  const recentAccidents           = useRecentAccidents()
  const pendingCount = recentAccidents.filter((a) => a.event.status === 'pending').length
  return { alerts: confirmedCount + pendingCount }
}

const Badge = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] flex items-center
      justify-center rounded-full bg-red-500 text-white text-[8px] font-bold px-0.5 leading-none">
      {n > 99 ? '99+' : n}
    </span>
  ) : null

// ── Desktop sidebar icon button ───────────────────────────────────────────────

const SidebarButton = ({
  item,
  isActive,
  onClick,
  badge = 0,
}: {
  item:     typeof coreNavItems[0]
  isActive: boolean
  onClick:  () => void
  badge?:   number
}) => {
  const Icon = isActive ? item.iconFilled : item.iconOutline
  const activeColor =
    item.id === 'alerts'  ? 'bg-red-600 text-white' :
    item.id === 'pending' ? 'bg-amber-500 text-white' :
                            'bg-[#008080] text-white'

  return (
    <button
      onClick={onClick}
      title={item.label}
      className={`relative w-10 h-10 flex items-center justify-center rounded-full
        transition-all duration-150 shrink-0 ${
        isActive ? activeColor : 'bg-white/5 text-white hover:bg-white hover:text-black'
      }`}
    >
      <Icon style={{ fontSize: 20 }} />
      <Badge n={badge} />
    </button>
  )
}

// ── Mobile bottom-nav tab button ──────────────────────────────────────────────

const MobileTabButton = ({
  item,
  isActive,
  onClick,
  badge = 0,
}: {
  item:     typeof coreNavItems[0]
  isActive: boolean
  onClick:  () => void
  badge?:   number
}) => {
  const Icon = isActive ? item.iconFilled : item.iconOutline
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-0.5 px-2 min-h-[44px]
        flex-1 min-w-0 transition-colors ${
        isActive ? 'text-[#00b3b3]' : 'text-white/50 active:text-white/80'
      }`}
    >
      <Icon style={{ fontSize: 26 }} />
      <span className="text-[10px] font-medium truncate leading-none">{item.label}</span>
      {badge > 0 && (
        <span className="absolute top-0.5 right-2 min-w-[14px] h-[14px] flex items-center
          justify-center rounded-full bg-red-500 text-white text-[8px] font-bold px-0.5">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export const Sidebar = () => {
  const navigate = useNavigate()
  const [activeNav, setActiveNav] = useState('dashboard')
  const badges = useBadges()

  const handleNav = (id: string, route: string) => {
    setActiveNav(id)
    navigate(route)
  }

  const getBadge = (id: string) =>
    id === 'alerts' ? badges.alerts : 0

  return (
    <>
      {/* ── Desktop sidebar ───────────────────────────────────────────── */}
      <aside className="hidden lg:flex w-16 bg-[#2B2B2B] shadow-lg fixed top-2 left-2 bottom-2
        rounded-xl flex-col items-center py-5 z-50">
        <div className="shrink-0">
          <div className="w-10 h-10 rounded-full flex items-center justify-center">
            <img src="/logo_white.png" alt="Visionix" className="w-9 h-9 object-contain" />
          </div>
        </div>

        <div className="w-8 h-px bg-white/10 shrink-0 mt-4" />

        <nav className="flex flex-col items-center gap-2 mt-4 w-full px-3">
          {coreNavItems.map((item) => (
            <SidebarButton
              key={item.id}
              item={item}
              isActive={activeNav === item.id}
              onClick={() => handleNav(item.id, item.route)}
              badge={getBadge(item.id)}
            />
          ))}
        </nav>

        <div className="flex-1" />

        <nav className="flex flex-col items-center gap-2 w-full px-3 pb-1">
          {bottomNavItems.map((item) => (
            <SidebarButton
              key={item.id}
              item={item}
              isActive={activeNav === item.id}
              onClick={() => handleNav(item.id, item.route)}
            />
          ))}
        </nav>
      </aside>

      {/* ── Mobile bottom navigation ──────────────────────────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#2B2B2B]
        h-[calc(54px_+_env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)]
        flex items-start pt-1.5 border-t border-white/10">
        {coreNavItems.map((item) => (
          <MobileTabButton
            key={item.id}
            item={item}
            isActive={activeNav === item.id}
            onClick={() => handleNav(item.id, item.route)}
            badge={getBadge(item.id)}
          />
        ))}
      </nav>
    </>
  )
}

export default Sidebar
