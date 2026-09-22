import { useReportsData }         from './hooks/useReportsData'
import { ReportsHeader }          from './components/ReportsHeader'
import { KpiStrip }               from './components/KpiStrip'
import { DetectionMetricsPanel }  from './components/DetectionMetricsPanel'
import { TrendChart }             from './components/TrendChart'
import { SeverityDonut }          from './components/SeverityDonut'
import { ResponseDistChart }      from './components/ResponseDistChart'
import { ZoneBarChart }           from './components/ZoneBarChart'
import { CameraTable }            from './components/CameraTable'
import { IncidentLog }            from './components/IncidentLog'

export const ReportsPage = () => {
  const {
    range, setRange,
    kpis, trend, prevTrend,
    severity, prevSeverity,
    responseDist,
    zones, cameras, incidents,
    performance,
  } = useReportsData()

  return (
    <div className="fixed top-[6rem] left-[5rem] right-[1rem] bottom-[1rem] flex flex-col gap-3 overflow-hidden card-enter anim-delay-0">
      <ReportsHeader range={range} onRangeChange={setRange} />

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal space-y-3 pb-2 pr-0.5">

        {/* Row 1 — KPI summary */}
        <KpiStrip kpis={kpis} range={range} trend={trend} />

        {/* Row 2 — Detection performance metrics */}
        <DetectionMetricsPanel data={performance} />

        {/* Row 2 — Primary trend + severity breakdown */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8">
            <TrendChart data={trend} prevData={prevTrend} />
          </div>
          <div className="col-span-4">
            <SeverityDonut data={severity} prevData={prevSeverity} />
          </div>
        </div>

        {/* Row 3 — Diagnostics: zone activity · response timing · camera health */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-3">
            <ZoneBarChart data={zones} />
          </div>
          <div className="col-span-3">
            <ResponseDistChart data={responseDist} />
          </div>
          <div className="col-span-6">
            <CameraTable cameras={cameras} />
          </div>
        </div>

        {/* Row 4 — Incident detail log */}
        <IncidentLog incidents={incidents} />

      </div>
    </div>
  )
}

export default ReportsPage
