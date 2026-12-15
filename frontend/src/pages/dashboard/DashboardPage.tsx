import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDashboardData }    from './hooks/useDashboardData'
import { ActiveAccidentsCard } from './components/ActiveAccidentsCard'
import { ResolvedCasesCard }   from './components/ResolvedCasesCard'
import { CameraFleetCard }     from './components/CameraFleetCard'
import { DetectionCard }       from './components/DetectionCard'
import { CCTVCard }            from './components/CCTVCard'
import { DashCard }            from './components/DashCard'
import { AlertFeed }           from './components/AlertFeed'
import { PendingVerification } from './components/PendingVerification'
import {
  fetchConfirmedAccidents, fetchPendingAccidents,
  type StoredAccident,
} from '../../api/accidents'

const POLL_MS = 10_000

export const DashboardPage = () => {
  const data      = useDashboardData()
  const navigate  = useNavigate()

  const [confirmed, setConfirmed] = useState<StoredAccident[]>([])
  const [pending,   setPending]   = useState<StoredAccident[]>([])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      const [c, p] = await Promise.allSettled([
        fetchConfirmedAccidents(20),
        fetchPendingAccidents(20),
      ])
      if (cancelled) return
      if (c.status === 'fulfilled') setConfirmed(Array.isArray(c.value) ? c.value : [])
      if (p.status === 'fulfilled') setPending(Array.isArray(p.value) ? p.value : [])
    }

    load()
    const id = setInterval(load, POLL_MS)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  return (
    <div className="
      fixed top-[calc(4rem_+_env(safe-area-inset-top))] left-0 right-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))]
      lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem]
      flex flex-col gap-6 px-4 pt-6 pb-6
      lg:gap-2.5 lg:px-0 lg:pt-0 lg:pb-0
      overflow-y-auto lg:overflow-hidden card-enter anim-delay-0
    ">

      <div className="lg:hidden">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-gray-900">Overview</h1>
        <p className="mt-0.5 text-[15px] text-gray-500">Live status of your cameras and incidents</p>
      </div>

      {/* ── KPI strip ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        <ActiveAccidentsCard
          count={data.activeAccidents}
          incidentsByDay={data.incidentsByDay}
          lastIncidentDaysAgo={data.lastIncidentDaysAgo}
          className="min-w-0 min-h-[10.5rem] card-enter anim-delay-0"
        />
        <ResolvedCasesCard
          count={data.resolvedCases}
          resolvedByDay={data.resolvedByDay}
          avgResolutionHrs={data.avgResolutionHrs}
          className="min-w-0 min-h-[10.5rem] card-enter anim-delay-1"
        />
        <CameraFleetCard
          online={data.cameraOnline}
          offline={data.cameraOffline}
          className="min-w-0 min-h-[10.5rem] card-enter anim-delay-2"
        />
        <DetectionCard
          accuracy={data.detectionAccuracy}
          events={data.detectionEvents}
          falsePositiveRate={data.falsePositiveRate}
          accuracyTrend={data.accuracyTrend}
          detectionsByDay={data.detectionsByDay}
          className="min-w-0 min-h-[10.5rem] card-enter anim-delay-3"
        />
      </div>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-3 lg:gap-2.5 lg:flex-1 min-h-0 shrink-0 lg:shrink">

        {/* CCTV — full height on desktop, a 16:9 block on phones */}
        <CCTVCard className="col-span-1 lg:col-span-6 h-72 lg:h-auto card-enter anim-delay-1" />

        {/* Live alerts */}
        <DashCard
          title="Live Alerts"
          badge={confirmed.length}
          action="View all alerts"
          onAction={() => navigate('/alerts')}
          className="col-span-1 lg:col-span-3 min-h-[20rem] lg:min-h-0 card-enter anim-delay-2"
        >
          <AlertFeed
            accidents={confirmed}
            onViewAll={() => navigate('/alerts')}
            onResolved={(id) => setConfirmed((prev) => prev.filter((a) => a.id !== id))}
          />
        </DashCard>

        {/* Pending review */}
        <DashCard
          title="Pending Review"
          badge={pending.length}
          action="View all pending"
          onAction={() => navigate('/alerts?tab=pending')}
          className="col-span-1 lg:col-span-3 min-h-[16rem] lg:min-h-0 card-enter anim-delay-3"
        >
          <PendingVerification accidents={pending} onReview={() => navigate('/alerts?tab=pending')} />
        </DashCard>

      </div>

    </div>
  )
}

export default DashboardPage
