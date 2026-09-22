import { useState, useEffect, useMemo } from 'react'
import { fetchMapCameras, fetchMapIncidents, fetchMapZones } from '../../../api/map'
import type { MapCamera, MapIncident, MapZone, CameraStatus } from '../data'

export interface MapFilters {
  activeZone: string | null
  statuses:   Record<CameraStatus, boolean>
}

const DEFAULT_FILTERS: MapFilters = {
  activeZone: null,
  statuses: { online: true, degraded: true, offline: true },
}

export const useMapFilter = () => {
  const [filters,          setFilters]          = useState<MapFilters>(DEFAULT_FILTERS)
  const [selectedCamera,   setSelectedCamera]   = useState<string | null>(null)
  const [selectedIncident, setSelectedIncident] = useState<string | null>(null)
  const [cameras,          setCameras]          = useState<MapCamera[]>([])
  const [incidents,        setIncidents]        = useState<MapIncident[]>([])
  const [zones,            setZones]            = useState<MapZone[]>([])

  useEffect(() => {
    fetchMapCameras().then(setCameras).catch(() => setCameras([]))
    fetchMapIncidents().then(setIncidents).catch(() => setIncidents([]))
    fetchMapZones().then(setZones).catch(() => setZones([]))
  }, [])

  const filteredCameras = useMemo(() =>
    cameras.filter((cam) => {
      if (filters.activeZone && cam.zone !== filters.activeZone) return false
      if (!filters.statuses[cam.status as CameraStatus]) return false
      return true
    }),
    [cameras, filters],
  )

  const focusPosition = useMemo<[number, number] | null>(() => {
    if (selectedCamera) {
      const c = cameras.find((c) => c.id === selectedCamera)
      return c?.lat != null && c?.lng != null ? [c.lat, c.lng] : null
    }
    if (selectedIncident) {
      const i = incidents.find((i) => i.id === selectedIncident)
      return i?.lat != null && i?.lng != null ? [i.lat, i.lng] : null
    }
    return null
  }, [selectedCamera, selectedIncident, cameras, incidents])

  const handleCameraSelect = (id: string) => {
    setSelectedIncident(null)
    setSelectedCamera((prev) => (prev === id ? null : id))
  }

  const handleIncidentSelect = (id: string) => {
    setSelectedCamera(null)
    setSelectedIncident((prev) => (prev === id ? null : id))
  }

  return {
    filters,
    setFilters,
    filteredCameras,
    allCameras: cameras,
    incidents,
    zones,
    selectedCamera,
    selectedIncident,
    focusPosition,
    onCameraSelect:   handleCameraSelect,
    onIncidentSelect: handleIncidentSelect,
  }
}
