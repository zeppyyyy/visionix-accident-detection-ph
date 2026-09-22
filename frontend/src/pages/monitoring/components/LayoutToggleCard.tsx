import { GridViewOutlined, ViewColumnOutlined, DashboardOutlined } from '@mui/icons-material'
import { type Layout } from '../hooks/useMonitoringLayout'

interface LayoutToggleCardProps {
  layout: Layout
  onLayoutChange: (layout: Layout) => void
}

const BUTTONS = [
  { key: 'grid'   as Layout, Icon: GridViewOutlined,   title: '2-column grid' },
  { key: 'single' as Layout, Icon: ViewColumnOutlined, title: 'Single column'  },
  { key: 'wide'   as Layout, Icon: DashboardOutlined,  title: '3-column grid' },
] as const

export const LayoutToggleCard = ({ layout, onLayoutChange }: LayoutToggleCardProps) => (
  <div className="bg-white rounded-xl px-3 py-2 flex items-center gap-1 border border-gray-100 shadow-sm shrink-0">
    {BUTTONS.map(({ key, Icon, title }) => (
      <button
        key={key}
        type="button"
        title={title}
        onClick={() => onLayoutChange(key)}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
          layout === key
            ? 'bg-gray-100 text-gray-700'
            : 'text-gray-400 hover:bg-gray-50'
        }`}
      >
        <Icon style={{ fontSize: 17 }} />
      </button>
    ))}
  </div>
)

export default LayoutToggleCard
