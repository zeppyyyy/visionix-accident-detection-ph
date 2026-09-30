import { useState, useEffect } from 'react'
import type L from 'leaflet'
import { TuneOutlined, CloseOutlined } from '@mui/icons-material'
import { useMapFilter } from './hooks/useMapFilter'
import { useMapRoute } from './hooks/useMapRoute'
import { useResponderPosition } from './hooks/useResponderPosition'
import { DISPATCH_CENTER } from './data'
import { MapView } from './components/MapView'
import { MapStatsBar } from './components/MapStatsBar'
import { MapSidebar } from './components/MapSidebar'
import { MapInfoCard } from './components/MapInfoCard'
import { MapControls } from './components/MapControls'
import { RouteSheet } from './components/RouteSheet'

export const MapPage = () => {
  const [leafletMap, setLeafletMap]         = useState<L.Map | null>(null)
  const [mobileDrawerOpen, setMobileDrawer] = useState(false)

  const {
    filters, setFilters,
    filteredCameras, allCameras, incidents, zones,
    selectedCamera, selectedIncident, focusPosition,
    onCameraSelect, onIncidentSelect,
  } = useMapFilter()

  const selectedCameraData   = selectedCamera   ? allCameras.find((c) => c.id === selectedCamera)   ?? null : null
  const selectedIncidentData = selectedIncident ? incidents.find((i) => i.id === selectedIncident)   ?? null : null

  const routeDestination: [number, number] | null =
    selectedIncidentData?.lat != null && selectedIncidentData?.lng != null
      ? [selectedIncidentData.lat, selectedIncidentData.lng]
      : null

  const { routeCoords, routeMeta, loading: routeLoading } = useMapRoute(DISPATCH_CENTER, routeDestination)
  const { position: responderPosition, progress: responderProgress } = useResponderPosition(routeCoords)

  const handleClose = () => {
    if (selectedCamera)   onCameraSelect(selectedCamera)
    if (selectedIncident) onIncidentSelect(selectedIncident)
  }

  // Close drawer with Escape key
  useEffect(() => {
    if (!mobileDrawerOpen) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileDrawer(false) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mobileDrawerOpen])

  // Prevent body scroll when drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileDrawerOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileDrawerOpen])

  return (
    <>
      {/*
        Map container sizing:
          Mobile  (< lg): fixed inset-0 — true full-screen above the mobile bottom nav (z-50).
                          The mobile bottom nav sits on top via z-index hierarchy.
          Desktop (≥ lg): inset follows the AppShell layout offsets (sidebar + topbar).
      */}
      <div className="
        fixed inset-0 z-20 overflow-hidden card-enter anim-delay-0 touch-none overscroll-none
        lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem] lg:rounded-xl
      ">

        {/* ── Full-bleed map ─────────────────────────────────────────── */}
        <MapView
          cameras={filteredCameras}
          incidents={incidents}
          zones={zones}
          dispatchCenter={DISPATCH_CENTER}
          focusPosition={focusPosition}
          selectedCamera={selectedCamera}
          selectedIncident={selectedIncident}
          routeCoords={routeCoords}
          routeKey={selectedIncident ?? 'none'}
          responderPosition={responderPosition}
          onCameraClick={onCameraSelect}
          onIncidentClick={onIncidentSelect}
          onMapReady={setLeafletMap}
        />

        {/* ── Mobile mini-header ─────────────────────────────────────── */}
        {/*
          Replaces the TopBar on mobile (TopBar is hidden behind the full-screen map on mobile).
          Provides brand context + quick access to the Tracking Panel drawer.
        */}
        <div className="lg:hidden absolute top-0 left-0 right-0 z-[1000] pointer-events-auto
          bg-white/97 backdrop-blur-sm border-b border-gray-200/70 h-12 flex items-center px-4 gap-3">
          <span className="w-7 h-7 rounded-lg bg-[#2B2B2B] flex items-center justify-center shrink-0">
            <img src="/logo_white.png" alt="Visionix" className="w-5 h-5 object-contain" />
          </span>
          <span className="text-gray-800 text-sm font-semibold">Maps</span>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setMobileDrawer(true)}
            aria-label="Open tracking panel"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-gray-100 text-gray-600 active:bg-gray-200 transition-colors"
          >
            <TuneOutlined style={{ fontSize: 17 }} />
          </button>
        </div>

        {/* ── Stats bar ─────────────────────────────────────────────── */}
        {/*
          Mobile:  full-width strip just below the mini-header (top-12).
          Desktop: centred pill at top-4.
        */}
        <div className="
          absolute left-2 right-2 top-12
          lg:top-4 lg:left-1/2 lg:-translate-x-1/2 lg:right-auto lg:w-auto
          z-[1000] pointer-events-auto
        ">
          <MapStatsBar cameras={allCameras} incidents={incidents} />
        </div>

        {/* ── Desktop sidebar (Tracking Panel) ──────────────────────── */}
        {/* Hidden on mobile — replaced by the bottom drawer below. */}
        <div className="hidden lg:flex lg:flex-col absolute top-4 left-4 bottom-4 z-[1000] pointer-events-auto">
          <MapSidebar
            cameras={filteredCameras}
            allCameras={allCameras}
            incidents={incidents}
            filters={filters}
            onFiltersChange={setFilters}
            selectedCamera={selectedCamera}
            onCameraSelect={onCameraSelect}
            selectedIncident={selectedIncident}
            onIncidentSelect={onIncidentSelect}
          />
        </div>

        {/* ── Camera info card ──────────────────────────────────────── */}
        {/*
          Mobile:  full-width bottom sheet.
          Desktop: fixed-width card, top-right corner.
        */}
        {selectedCameraData && !selectedIncidentData && (
          <div className="
            absolute bottom-0 left-0 right-0
            lg:top-4 lg:bottom-auto lg:left-auto lg:right-4
            z-[1001] pointer-events-auto
          ">
            <MapInfoCard camera={selectedCameraData} onClose={handleClose} />
          </div>
        )}

        {/* ── Route sheet ───────────────────────────────────────────── */}
        {/*
          Mobile:  full-width bottom sheet (above the bottom nav via z-[1001]).
          Desktop: spans from after the sidebar to before the controls.
        */}
        {selectedIncidentData && (
          <div className="
            absolute bottom-0 left-0 right-0
            lg:bottom-4 lg:left-[17.75rem] lg:right-14
            z-[1001] pointer-events-auto
          ">
            <RouteSheet
              incident={selectedIncidentData}
              routeLoading={routeLoading}
              routeMeta={routeMeta}
              progress={responderProgress}
              onClose={handleClose}
            />
          </div>
        )}

        {/* ── Map controls (zoom / recenter) ────────────────────────── */}
        {/*
          Mobile:  top-right, below stats bar, large touch targets.
          Desktop: bottom-right corner.
        */}
        <div className="
          absolute top-[7.5rem] right-2
          lg:top-auto lg:bottom-4 lg:right-4
          z-[1000] pointer-events-auto
        ">
          <MapControls leafletMap={leafletMap} />
        </div>

      </div>

      {/* ── Mobile tracking panel drawer ──────────────────────────────── */}
      {/*
        Rendered outside the map container so the backdrop can cover it.
        z-[200] sits above the map (z-20) but below the mobile bottom nav (z-50).
        The bottom nav is still accessible while the drawer is open.
      */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[200] flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileDrawer(false)}
            aria-hidden="true"
          />

          {/* Drawer */}
          <div
            className="relative bg-white rounded-t-2xl overflow-hidden sheet-slide-up drawer-max-h"
            role="dialog"
            aria-modal="true"
            aria-label="Tracking Panel"
          >
            {/* Handle + close button */}
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-100 shrink-0">
              <div className="flex-1 flex justify-center">
                <div className="w-8 h-1 rounded-full bg-gray-200" />
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawer(false)}
                aria-label="Close panel"
                className="absolute right-4 top-3 w-7 h-7 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
              >
                <CloseOutlined style={{ fontSize: 14 }} />
              </button>
            </div>

            {/* Sidebar content — full-height within drawer */}
            <div className="overflow-y-auto drawer-body-max-h">
              <MapSidebar
                cameras={filteredCameras}
                allCameras={allCameras}
                incidents={incidents}
                filters={filters}
                onFiltersChange={setFilters}
                selectedCamera={selectedCamera}
                onCameraSelect={(id) => { onCameraSelect(id); setMobileDrawer(false) }}
                selectedIncident={selectedIncident}
                onIncidentSelect={(id) => { onIncidentSelect(id); setMobileDrawer(false) }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default MapPage
