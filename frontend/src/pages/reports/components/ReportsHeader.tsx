// frontend/src/pages/reports/components/ReportsHeader.tsx
import type { TimeRange } from '../data'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { ExportMenu } from './ExportMenu'

const RANGES: TimeRange[] = ['7D', '30D', '90D', '1Y']

interface Props {
  range:          TimeRange
  onRangeChange:  (r: TimeRange) => void
  onExportCsv:    () => void
  onPrint:        () => void
  exportDisabled: boolean
}

export const ReportsHeader = ({ range, onRangeChange, onExportCsv, onPrint, exportDisabled }: Props) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-2xl font-bold leading-tight text-gray-900">Reports &amp; Analytics</h1>
      <p className="mt-1 text-sm text-gray-500">Incidents, camera health and AI detection accuracy</p>
    </div>
    <div className="flex items-center gap-3 print:hidden">
      <SegmentedControl
        options={RANGES.map((r) => ({ value: r, label: r }))}
        value={range}
        onChange={onRangeChange}
        ariaLabel="Time range"
      />
      <ExportMenu onCsv={onExportCsv} onPrint={onPrint} disabled={exportDisabled} />
    </div>
  </div>
)

export default ReportsHeader
