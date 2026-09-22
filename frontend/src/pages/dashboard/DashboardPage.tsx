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
      fixed top-16 left-0 right-0 bottom-14
      lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem]
      flex flex-col gap-2.5 px-4 pt-3 pb-3
      lg:px-0 lg:pt-0 lg:pb-0
      overflow-hidden card-enter anim-delay-0
    ">

      {/* ── KPI strip ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-2.5 shrink-0">
        <ActiveAccidentsCard
          count={data.activeAccidents}
          incidentsByDay={data.incidentsByDay}
          lastIncidentDaysAgo={data.lastIncidentDaysAgo}
          className="card-enter anim-delay-0"
        />
        <ResolvedCasesCard
          count={data.resolvedCases}
          resolvedByDay={data.resolvedByDay}
          avgResolutionHrs={data.avgResolutionHrs}
          className="card-enter anim-delay-1"
        />
        <CameraFleetCard
          online={data.cameraOnline}
          offline={data.cameraOffline}
          className="card-enter anim-delay-2"
        />
        <DetectionCard
          accuracy={data.detectionAccuracy}
          events={data.detectionEvents}
          falsePositiveRate={data.falsePositiveRate}
          accuracyTrend={data.accuracyTrend}
          className="card-enter anim-delay-3"
        />
      </div>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0">

        {/* CCTV — full height */}
        <CCTVCard className="col-span-6 card-enter anim-delay-1" />

        {/* Live alerts */}
        <DashCard
          title="Live Alerts"
          badge={confirmed.length}
          action="View all alerts"
          onAction={() => navigate('/alerts')}
          className="col-span-3 card-enter anim-delay-2"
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
          className="col-span-3 card-enter anim-delay-3"
        >
          <PendingVerification accidents={pending} onReview={() => navigate('/alerts?tab=pending')} />
        </DashCard>

      </div>

    </div>
  )
}

export default DashboardPage
