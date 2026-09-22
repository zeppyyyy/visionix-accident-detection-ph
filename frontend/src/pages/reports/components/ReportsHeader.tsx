import { FileDownloadOutlined } from '@mui/icons-material'
import type { TimeRange } from '../data'

interface ReportsHeaderProps {
  range:          TimeRange
  onRangeChange:  (r: TimeRange) => void
}

const RANGES: TimeRange[] = ['7D', '30D', '90D']

const RANGE_LABEL: Record<TimeRange, string> = {
  '7D':  'Last 7 days',
  '30D': 'Last 30 days',
  '90D': 'Last 90 days',
}

export const ReportsHeader = ({ range, onRangeChange }: ReportsHeaderProps) => (
  <div className="flex items-center justify-between shrink-0">
    <div>
      <h1 className="text-gray-900 text-base font-bold leading-none">Reports &amp; Analytics</h1>
      <p className="text-gray-400 text-xs mt-0.5">
        Incident history · Camera performance · Detection accuracy
      </p>
    </div>

    <div className="flex items-center gap-2.5">
      <div className="flex items-center bg-white border border-gray-200 rounded-xl p-1 gap-0.5 shadow-sm">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onRangeChange(r)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              range === r
                ? 'bg-[#008080] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="flex items-center gap-1.5 px-4 py-2 bg-[#008080] hover:bg-[#006666] text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
      >
        <FileDownloadOutlined style={{ fontSize: 15 }} />
        Export
      </button>
    </div>
  </div>
)

export default ReportsHeader
