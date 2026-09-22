import { CalendarTodayOutlined } from '@mui/icons-material'

interface DateTimeCardProps {
  dateStr: string
  timeStr: string
}

export const DateTimeCard = ({ dateStr, timeStr }: DateTimeCardProps) => (
  <div className="flex-1 bg-white rounded-xl px-4 py-3 flex items-center gap-2 border border-gray-100 shadow-sm min-w-0">
    <CalendarTodayOutlined style={{ fontSize: 17 }} className="text-[#E7BE54] shrink-0" />
    <span className="text-gray-700 text-sm truncate">{dateStr}</span>
    <span className="text-gray-400 text-sm shrink-0">{timeStr}</span>
  </div>
)

export default DateTimeCard
