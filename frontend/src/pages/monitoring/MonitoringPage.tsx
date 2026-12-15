import { useState } from 'react'
import {
  GridViewOutlined, ViewColumnOutlined, DashboardOutlined, TuneOutlined, CloseOutlined,
} from '@mui/icons-material'
import { useMonitoringLayout, type Layout } from './hooks/useMonitoringLayout'
import { useLiveClock }                     from './hooks/useLiveClock'
import { useMonitoringAlerts }              from './hooks/useMonitoringAlerts'
import { useDevices }                       from '../../contexts/DeviceContext'
import { getCameraStreamUrl, TILE_PREVIEW_WIDTH } from '../../api/devices'
import { MonitoringSidebar }  from './components/MonitoringSidebar'
import { CameraGrid }         from './components/CameraGrid'
import { CameraDetailView }   from './components/CameraDetailView'
import { ActiveAlertBanner }  from './components/ActiveAlertBanner'

const LAYOUT_BTNS: { key: Layout; Icon: typeof GridViewOutlined; title: string }[] = [
  { key: 'grid',   Icon: GridViewOutlined,   title: '2-up grid'    },
  { key: 'single', Icon: ViewColumnOutlined, title: 'Single column' },
  { key: 'wide',   Icon: DashboardOutlined,  title: '3-up grid'    },
]

export const MonitoringPage = () => {
  const { layout, setLayout, cols }  = useMonitoringLayout()
  const { dateStr, timeStr }         = useLiveClock()
  const { cameras: apiCameras, loading: devicesLoading } = useDevices()
  const { toast, dismiss, alertCameraIds } = useMonitoringAlerts()

  const [selected,     setSelected]     = useState<string | null>(null)
  const [selectedZone, setSelectedZone] = useState<string | null>(null)
  const [removed,      setRemoved]      = useState<Set<string>>(new Set())
  const [sidebarOpen,  setSidebarOpen]  = useState(false)

  const streamUrlMap = Object.fromEntries(apiCameras.map((c) => [c.id, getCameraStreamUrl(c.id, TILE_PREVIEW_WIDTH)]))
  const labelMap     = Object.fromEntries(apiCameras.map((c) => [c.id, c.display_name || c.zone_name]))
  const statusMap    = Object.fromEntries(apiCameras.map((c) => [c.id, c.status]))

  const filteredCams = selectedZone
    ? apiCameras.filter((c) => c.zone_name === selectedZone)
    : apiCameras
  const visibleCameras = filteredCams
    .filter((c) => !removed.has(c.id))
    .map((c) => c.id)

  const handleRemove = (id: string) => {
    setRemoved((prev) => new Set(prev).add(id))
    setSelected(null)
  }

  const handleZoneSelect = (zone: string | null) => {
    setSelectedZone(zone)
    setSelected(null)
  }

  const handleViewCamera = (cameraId: string) => {
    const found = apiCameras.find((c) => c.display_name === cameraId || c.id === cameraId)
    if (found) setSelected(found.id)
  }

  return (
    <>
      {/* ── Fixed toast overlay — slides in from top, auto-dismisses ── */}
      <ActiveAlertBanner
        toast={toast}
        onDismiss={dismiss}
        onView={handleViewCamera}
      />

      {/* ── Desktop sidebar ── */}
      <div className="hidden lg:block fixed top-[6rem] left-[5rem] bottom-[1rem] w-60 xl:w-64">
        <MonitoringSidebar
          selected={selected}
          onSelect={setSelected}
          selectedZone={selectedZone}
          onZoneSelect={handleZoneSelect}
          alertCameraIds={alertCameraIds}
        />
      </div>

      {/* ── Main panel ── */}
      <div className="
        fixed top-[calc(4rem_+_env(safe-area-inset-top))] left-0 right-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))]
        flex flex-col gap-3 px-4 pt-3 pb-3
        lg:top-[6rem] lg:left-[21rem] xl:left-[22rem] lg:right-[1rem] lg:bottom-[1rem]
        lg:px-0 lg:pt-0 lg:pb-0 lg:gap-4
      ">

        {/* Header bar */}
        <div className="flex items-center gap-3 shrink-0 min-h-[2rem]">

          <button
            type="button"
            aria-label="Open camera list"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-8 h-8 flex items-center justify-center rounded-xl
              bg-white border border-gray-200 text-gray-500 shadow-sm shrink-0"
          >
            <TuneOutlined style={{ fontSize: 17 }} />
          </button>

          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse shrink-0" />
            <span className="text-xs text-gray-500 hidden sm:block">{dateStr}</span>
            <span className="text-xs text-gray-400 font-mono tabular-nums">{timeStr}</span>
          </div>

          {selectedZone && (
            <span className="text-xs font-semibold text-[#008080] bg-[#008080]/10
              border border-[#008080]/20 px-2.5 py-1 rounded-full">
              {selectedZone}
            </span>
          )}

          <div className="flex-1" />

          <span className="text-[11px] text-gray-400 hidden sm:block tabular-nums">
            {visibleCameras.length} feeds
          </span>

          {!selected && (
            <div className="flex items-center bg-white border border-gray-200 rounded-xl
              overflow-hidden shadow-sm shrink-0">
              {LAYOUT_BTNS.map(({ key, Icon, title }) => (
                <button
                  key={key}
                  type="button"
                  title={title}
                  onClick={() => setLayout(key)}
                  className={`w-8 h-8 flex items-center justify-center transition-colors ${
                    layout === key ? 'bg-gray-100 text-gray-700' : 'text-gray-400 hover:bg-gray-50'
                  }`}
                >
                  <Icon style={{ fontSize: 16 }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Camera grid or detail view */}
        {selected ? (
          <CameraDetailView
            key={selected}
            camera={selected}
            onClose={() => setSelected(null)}
            onRemove={handleRemove}
          />
        ) : devicesLoading && visibleCameras.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-gray-200 border-t-[#008080] animate-spin" />
          </div>
        ) : visibleCameras.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
              <GridViewOutlined style={{ fontSize: 24 }} className="text-gray-300" />
            </div>
            <p className="text-sm font-medium text-gray-500">No cameras to display</p>
            <p className="text-xs text-gray-400">Add a device using the button in the top bar</p>
          </div>
        ) : (
          <CameraGrid
            cameras={visibleCameras}
            cols={cols}
            onSelect={setSelected}
            streamUrlMap={streamUrlMap}
            labelMap={labelMap}
            statusMap={statusMap}
          />
        )}
      </div>

      {/* ── Mobile sidebar drawer ── */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-[200] flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative bg-white rounded-t-2xl overflow-hidden sheet-slide-up drawer-max-h"
            role="dialog"
            aria-modal="true"
            aria-label="Camera list"
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-100 shrink-0">
              <div className="flex-1 flex justify-center">
                <div className="w-8 h-1 rounded-full bg-gray-200" />
              </div>
              <button
                type="button"
                title="Close camera list"
                onClick={() => setSidebarOpen(false)}
                className="absolute right-4 top-3 w-7 h-7 flex items-center justify-center
                  rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors"
              >
                <CloseOutlined style={{ fontSize: 14 }} />
              </button>
            </div>
            <div className="overflow-y-auto drawer-body-max-h">
              <MonitoringSidebar
                selected={selected}
                onSelect={(cam) => { setSelected(cam); setSidebarOpen(false) }}
                selectedZone={selectedZone}
                onZoneSelect={(zone) => { handleZoneSelect(zone); setSidebarOpen(false) }}
                alertCameraIds={alertCameraIds}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default MonitoringPage
