import { CalendarTodayOutlined, LocationOnOutlined } from '@mui/icons-material'

interface MonitoringInfoBarProps {
  dateStr: string
  timeStr: string
}

export const MonitoringInfoBar = ({ dateStr, timeStr }: MonitoringInfoBarProps) => (
  <div className="flex-1 bg-white rounded-xl px-4 py-3 flex items-center gap-4 shrink-0 border border-gray-100 shadow-sm">

    {/* Date + time */}
    <div className="flex items-center gap-2 shrink-0">
      <CalendarTodayOutlined style={{ fontSize: 15 }} className="text-gray-400" />
      <span className="text-gray-700 text-sm">{dateStr}</span>
      <span className="text-gray-400 text-sm">{timeStr}</span>
    </div>

    {/* Location */}
    <div className="flex items-center gap-1.5 min-w-0">
      <LocationOnOutlined style={{ fontSize: 15 }} className="text-gray-400 shrink-0" />
      <span className="text-gray-600 text-sm truncate">San Pedro, Hagonoy, Bulacan, Philippines</span>
    </div>

  </div>
)

export default MonitoringInfoBar
