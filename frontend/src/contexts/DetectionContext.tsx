import {
  createContext, useContext, useEffect, useRef, useState, useCallback,
  type ReactNode,
} from 'react'
import { useDevices } from './DeviceContext'
import { getDetectionWsUrl } from '../api/detection'
import type { DetectionFrame, AccidentDetection } from '../api/detection'
import type { DetectionStatus } from '../hooks/useDetectionStream'

export interface CameraDetection {
  status:       DetectionStatus
  lastFrame:    DetectionFrame | null
  lastAccident: AccidentDetection | null
}

export interface RecentAccident {
  cameraId:  string
  event:     AccidentDetection
  timestamp: string
}

interface DetectionContextValue {
  getDetection:      (cameraId: string) => CameraDetection
  recentAccidents:   RecentAccident[]   // all statuses
  confirmedCount:    number             // unread confirmed count (for badge)
  clearConfirmed:    () => void         // call when user visits Alerts page
}

const DetectionContext = createContext<DetectionContextValue | null>(null)

const DEFAULT: CameraDetection = { status: 'connecting', lastFrame: null, lastAccident: null }
const RECONNECT_MS   = 5_000
const MAX_RECENT_ACC = 50

// ── Alert sound (Web Audio API — no audio file needed) ────────────────────────
let _audioCtx: AudioContext | null = null
const _getCtx = (): AudioContext | null => {
  if (!_audioCtx) {
    try { _audioCtx = new AudioContext() } catch { return null }
  }
  return _audioCtx
}
// Resume suspended context on first user gesture so subsequent alerts play
if (typeof window !== 'undefined') {
  window.addEventListener('click', () => {
    const ctx = _getCtx()
    if (ctx?.state === 'suspended') ctx.resume()
  }, { once: true })
}
const _playAlertSound = () => {
  const ctx = _getCtx()
  if (!ctx || ctx.state === 'suspended') return

  // Two-tone emergency-siren wail (like an ambulance), not a soft beep:
  // sawtooth (harsh/piercing, not sine) at high gain, sweeping between two
  // tones continuously for several seconds so it can't be missed or mistaken
  // for a notification sound.
  const SIREN_GAIN     = 0.9     // near-max before clipping
  const TONE_LOW       = 500     // Hz
  const TONE_HIGH      = 900     // Hz
  const SWEEP_DUR      = 0.35    // seconds per up/down sweep
  const TOTAL_DUR      = 4.0     // total siren length

  const osc  = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain); gain.connect(ctx.destination)
  osc.type = 'sawtooth'

  const t0 = ctx.currentTime
  gain.gain.setValueAtTime(SIREN_GAIN, t0)
  osc.frequency.setValueAtTime(TONE_LOW, t0)   // starting pitch, before any ramps are scheduled

  let t = t0
  while (t < t0 + TOTAL_DUR) {
    osc.frequency.linearRampToValueAtTime(TONE_HIGH, t + SWEEP_DUR)
    t += SWEEP_DUR
    osc.frequency.linearRampToValueAtTime(TONE_LOW, t + SWEEP_DUR)
    t += SWEEP_DUR
  }

  // Fade out at the very end instead of a hard stop (avoids a click).
  gain.gain.setValueAtTime(SIREN_GAIN, t0 + TOTAL_DUR - 0.1)
  gain.gain.linearRampToValueAtTime(0.0001, t0 + TOTAL_DUR)

  osc.start(t0)
  osc.stop(t0 + TOTAL_DUR)
}

export const useDetection = (cameraId: string): CameraDetection => {
  const ctx = useContext(DetectionContext)
  if (!ctx) throw new Error('useDetection must be inside DetectionProvider')
  return ctx.getDetection(cameraId)
}

export const useRecentAccidents = (): RecentAccident[] => {
  const ctx = useContext(DetectionContext)
  if (!ctx) throw new Error('useRecentAccidents must be inside DetectionProvider')
  return ctx.recentAccidents
}

export const useConfirmedCount = (): { count: number; clear: () => void } => {
  const ctx = useContext(DetectionContext)
  if (!ctx) throw new Error('useConfirmedCount must be inside DetectionProvider')
  return { count: ctx.confirmedCount, clear: ctx.clearConfirmed }
}

export const DetectionProvider = ({ children }: { children: ReactNode }) => {
  const { cameras } = useDevices()
  const [state,           setState]           = useState<Record<string, CameraDetection>>({})
  const [recentAccidents, setRecentAccidents] = useState<RecentAccident[]>([])
  const [confirmedCount,  setConfirmedCount]  = useState(0)

  const wsMap     = useRef<Record<string, WebSocket>>({})
  const timerMap  = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const activeIds = useRef<Set<string>>(new Set())

  const setCamera = useCallback((id: string, patch: Partial<CameraDetection>) => {
    setState((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? DEFAULT), ...patch },
    }))
  }, [])

  const connect = useCallback((id: string) => {
    if (!activeIds.current.has(id)) return
    if (wsMap.current[id]) return

    setCamera(id, { status: 'connecting' })
    const ws = new WebSocket(getDetectionWsUrl(id))
    wsMap.current[id] = ws

    ws.onopen = () => setCamera(id, { status: 'live' })
    ws.onerror = () => setCamera(id, { status: 'error' })

    ws.onmessage = (e: MessageEvent) => {
      try {
        const frame = JSON.parse(e.data as string) as DetectionFrame
        const accidents: AccidentDetection[] = frame.accidents ?? []
        const lastAccident = accidents.length > 0 ? accidents[accidents.length - 1] : null

        setCamera(id, { status: 'live', lastFrame: frame, lastAccident })

        if (accidents.length > 0) {
          const newConfirmed = accidents.filter((a) => a.status === 'confirmed').length

          const entries: RecentAccident[] = accidents.map((a) => ({
            cameraId:  id,
            event:     a,
            timestamp: frame.timestamp,
          }))

          setRecentAccidents((prev) =>
            [...entries, ...prev].slice(0, MAX_RECENT_ACC),
          )

          if (newConfirmed > 0) {
            setConfirmedCount((n) => n + newConfirmed)
            _playAlertSound()
          }
        }
      } catch { /* ignore malformed */ }
    }

    ws.onclose = () => {
      delete wsMap.current[id]
      if (!activeIds.current.has(id)) return
      setCamera(id, { status: 'idle' })
      timerMap.current[id] = setTimeout(() => connect(id), RECONNECT_MS)
    }
  }, [setCamera])

  const disconnect = useCallback((id: string) => {
    activeIds.current.delete(id)
    clearTimeout(timerMap.current[id])
    delete timerMap.current[id]
    const ws = wsMap.current[id]
    if (ws) {
      ws.onclose = null
      ws.close()
      delete wsMap.current[id]
    }
    setState((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  useEffect(() => {
    const allIds = new Set(cameras.map((c) => c.id))
    for (const id of activeIds.current) {
      if (!allIds.has(id)) disconnect(id)
    }
    for (const id of allIds) {
      if (!activeIds.current.has(id)) {
        activeIds.current.add(id)
        connect(id)
      }
    }
  }, [cameras, connect, disconnect])

  useEffect(() => {
    return () => { for (const id of [...activeIds.current]) disconnect(id) }
  }, [disconnect])

  const getDetection = useCallback(
    (id: string): CameraDetection => state[id] ?? DEFAULT,
    [state],
  )

  const clearConfirmed = useCallback(() => setConfirmedCount(0), [])

  return (
    <DetectionContext.Provider
      value={{ getDetection, recentAccidents, confirmedCount, clearConfirmed }}
    >
      {children}
    </DetectionContext.Provider>
  )
}
