import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import { fetchCameras, fetchZones } from '../api/devices'
import type { ApiCamera, ApiZone } from '../types/device'

const CACHE_KEY_CAMERAS = 'resq_cameras_v1'
const CACHE_KEY_ZONES   = 'resq_zones_v1'

function readCache<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}

function writeCache<T>(key: string, data: T[]): void {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* quota full */ }
}

interface DeviceContextValue {
  cameras:     ApiCamera[]
  zones:       ApiZone[]
  loading:     boolean
  isModalOpen: boolean
  openModal:   () => void
  closeModal:  () => void
  refresh:     () => Promise<void>
}

const DeviceContext = createContext<DeviceContextValue | null>(null)

export const useDevices = () => {
  const ctx = useContext(DeviceContext)
  if (!ctx) throw new Error('useDevices must be used inside DeviceProvider')
  return ctx
}

export const DeviceProvider = ({ children }: { children: ReactNode }) => {
  // Seed from cache so cameras appear instantly on page refresh
  const [cameras,     setCameras]     = useState<ApiCamera[]>(() => readCache<ApiCamera>(CACHE_KEY_CAMERAS))
  const [zones,       setZones]       = useState<ApiZone[]>(()   => readCache<ApiZone>(CACHE_KEY_ZONES))
  const [loading,     setLoading]     = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const [cams, zns] = await Promise.all([fetchCameras(), fetchZones()])
      setCameras(cams)
      setZones(zns)
      writeCache(CACHE_KEY_CAMERAS, cams)
      writeCache(CACHE_KEY_ZONES, zns)
    } catch {
      // backend offline — keep whatever is in state (cache already populated)
    } finally {
      setLoading(false)
    }
  }, [])

  // Load on mount, then poll every 10 s so newly-added cameras appear automatically
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 10_000)
    return () => clearInterval(id)
  }, [refresh])

  const openModal  = useCallback(() => setIsModalOpen(true),  [])
  const closeModal = useCallback(() => setIsModalOpen(false), [])

  return (
    <DeviceContext.Provider value={{ cameras, zones, loading, isModalOpen, openModal, closeModal, refresh }}>
      {children}
    </DeviceContext.Provider>
  )
}
