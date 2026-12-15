import { useState } from 'react'
import { useReportsData } from './hooks/useReportsData'
import { ReportsHeader }     from './components/ReportsHeader'
import { ReportsSkeleton }   from './components/ReportsSkeleton'
import { ReportSection }     from './components/ReportSection'
import { HeadlineSummary }   from './components/HeadlineSummary'
import { OverviewKpis }      from './components/OverviewKpis'
import { IncidentTrendChart } from './components/IncidentTrendChart'
import { SeverityBar }       from './components/SeverityBar'
import { AiMetricCard }      from './components/AiMetricCard'
import { PrecisionChart }    from './components/PrecisionChart'
import { ReviewTimeChart }   from './components/ReviewTimeChart'
import { ZoneBars }          from './components/ZoneBars'
import { ResponseTimes }     from './components/ResponseTimes'
import { CameraHealth }      from './components/CameraHealth'
import { IncidentList }      from './components/IncidentList'
import { EvaluationSection } from './components/EvaluationSection'
import { buildHeadline }     from './lib/headline'
import { buildReportCsv, csvFilename } from './lib/exportCsv'
import { downloadCsv }       from './lib/download'
import { diff, formatMinutes, plural } from './lib/format'

const RANGE_DAYS = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365 } as const

const RANGE_LABEL = { '7D': 'Last 7 days', '30D': 'Last 30 days', '90D': 'Last 90 days', '1Y': 'Last 12 months' } as const

const pct     = (v: number | null) => (v == null ? 'n/a' : `${v.toFixed(1)}%`)
const pctText = (v: number | null) => (v == null ? null : `${v.toFixed(1)}%`)

export const ReportsPage = () => {
  const {
    range, loadedRange, setRange, loading, error, reload,
    kpis, trend, prevTrend,
    severity, prevSeverity,
    responseDist,
    zones, cameras, incidents,
    performance: perf,
  } = useReportsData()

  const [everLoaded, setEverLoaded] = useState(false)
  if (!everLoaded && !loading && !error) setEverLoaded(true)

  const headline = buildHeadline({
    range:         loadedRange,
    total:         kpis.total,
    totalDelta:    kpis.totalDelta,
    resRate:       kpis.resRate,
    needAttention: kpis.offlineCount + kpis.degradedCount,
    cameraCount:   kpis.cameraCount,
  })

  const reviewed = perf.truePositives + perf.falsePositives

  const handleCsv = () => {
    const now = new Date()
    const csv = buildReportCsv({
      range:       RANGE_LABEL[loadedRange],
      generatedAt: now,
      summary: [
        { label: 'Total incidents',      value: String(kpis.total) },
        { label: 'Resolution rate',      value: kpis.resRate !== null ? `${kpis.resRate}%` : 'n/a' },
        { label: 'Unresolved incidents', value: String(kpis.unresolvedCount) },
        { label: 'Camera uptime',        value: kpis.cameraCount > 0 ? `${kpis.avgUptime}%` : 'n/a' },
        { label: 'Precision',            value: pct(perf.precision) },
        { label: 'F1 score',             value: pct(perf.f1Score) },
        { label: 'Recall',               value: pct(perf.recallEst) },
        { label: 'False alarm rate',     value: pct(perf.falseAlarmRate) },
        { label: 'Avg review time',      value: formatMinutes(perf.avgResponseMin) ?? 'n/a' },
      ],
      incidents,
    })
    downloadCsv(csvFilename(loadedRange, now), csv)
  }

  const showContent = everLoaded
  const showSkeleton = !everLoaded && (loading || !error)

  return (
    <div className="reports-page max-w-[1600px] space-y-8 pb-6">
      <ReportsHeader
        range={range}
        onRangeChange={setRange}
        onExportCsv={handleCsv}
        onPrint={() => window.print()}
        exportDisabled={!showContent || loading || !!error}
      />

      <p className="hidden text-xs text-gray-500 print:block">
        {RANGE_LABEL[loadedRange]} · generated {new Date().toLocaleString()}
      </p>

      {error && (
        <div role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          <span>
            Couldn&rsquo;t load the report{showContent ? ' — showing the last loaded data' : ''} ({error}).
          </span>
          <button type="button" onClick={reload} disabled={loading}
            className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50">
            Retry
          </button>
        </div>
      )}

      {showSkeleton && <ReportsSkeleton />}

      {showContent && (
        <div className={`space-y-8 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <HeadlineSummary text={headline} />

          <ReportSection title="Overview" subtitle="How the period went, at a glance">
            <OverviewKpis kpis={kpis} trend={trend} />
          </ReportSection>

          <ReportSection title="Incident trends" subtitle="How incident volume and severity changed">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <IncidentTrendChart data={trend} prevData={prevTrend} className="lg:col-span-8 anim-delay-1" />
              <SeverityBar data={severity} prevData={prevSeverity} className="lg:col-span-4 anim-delay-2" />
            </div>
          </ReportSection>

          <ReportSection
            title="AI accuracy"
            subtitle={`Computed from ${plural(reviewed, 'human-reviewed event')} · ${perf.truePositives} confirmed · ${perf.falsePositives} false alarms · ${perf.pending} pending`}
          >
            <div className="grid auto-rows-fr grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
              <AiMetricCard
                label="Precision" valueText={pctText(perf.precision)}
                delta={diff(perf.precision, perf.prevPrecision)}
                info="Of the detections a person reviewed, the share confirmed as real accidents: TP ÷ (TP + FP). The main detection-quality number."
                className="anim-delay-0"
              />
              <AiMetricCard
                label="F1 score" valueText={pctText(perf.f1Score)}
                delta={diff(perf.f1Score, perf.prevF1Score)}
                info="Balances precision and recall: 2·P·R ÷ (P + R). Not measured until recall is."
                className="anim-delay-1"
              />
              <AiMetricCard
                label="Recall" valueText={pctText(perf.recallEst)}
                delta={diff(perf.recallEst, perf.prevRecallEst)}
                info="Confirmed accidents ÷ true accidents in the reviewed footage. Not measured until a ground-truth review is recorded under Technical evaluation."
                className="anim-delay-2"
              />
              <AiMetricCard
                label="False alarm rate" lowerIsBetter
                valueText={pctText(perf.falseAlarmRate)}
                delta={diff(perf.falseAlarmRate, perf.prevFalseAlarmRate)}
                info="Share of reviewed detections that were false alarms: FP ÷ (TP + FP), which equals 1 − precision. Lower is better."
                className="anim-delay-3"
              />
              <AiMetricCard
                label="Avg review time" valueText={formatMinutes(perf.avgResponseMin)} delta={null}
                info="Average time from an AI detection to a person's review decision."
                className="anim-delay-4"
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PrecisionChart data={perf.precisionTrend} className="anim-delay-1" />
              <ReviewTimeChart data={perf.responseTimeTrend} className="anim-delay-2" />
            </div>
          </ReportSection>

          <ReportSection title="Locations & cameras" subtitle="Where incidents happen and how cameras are doing">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <ZoneBars data={zones} className="anim-delay-1" />
              <ResponseTimes data={responseDist} className="anim-delay-2" />
              <CameraHealth cameras={cameras} className="anim-delay-3" />
            </div>
          </ReportSection>

          <ReportSection title="Incident log" subtitle="Every incident in this period">
            <IncidentList incidents={incidents} className="anim-delay-1" />
          </ReportSection>

          <ReportSection
            title="Technical evaluation"
            subtitle="Objective metrics for this period. A metric marked Not measured needs the data named on its card."
          >
            <EvaluationSection days={RANGE_DAYS[loadedRange]} />
          </ReportSection>
        </div>
      )}
    </div>
  )
}

export default ReportsPage
