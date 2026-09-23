import { FileDownloadOutlined } from '@mui/icons-material'
import type { TimeRange } from '../data'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'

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
      <SegmentedControl
        options={RANGES.map((r) => ({ value: r, label: r }))}
        value={range}
        onChange={onRangeChange}
      />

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
