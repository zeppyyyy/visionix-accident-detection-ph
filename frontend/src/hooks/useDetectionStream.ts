import { useState, useEffect, useRef, useCallback } from 'react'
import { getDetectionWsUrl } from '../api/detection'
import type { DetectionFrame } from '../api/detection'

export type DetectionStatus = 'idle' | 'connecting' | 'live' | 'error' | 'off'

export const useDetectionStream = (cameraId: string | null, enabled: boolean) => {
  const [status,    setStatus]    = useState<DetectionStatus>('off')
  const [lastFrame, setLastFrame] = useState<DetectionFrame | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onclose = null  // prevent re-triggering state
      wsRef.current.close()
      wsRef.current = null
    }
  }, [])

  const connect = useCallback((id: string) => {
    disconnect()
    setStatus('connecting')
    const ws = new WebSocket(getDetectionWsUrl(id))
    wsRef.current = ws

    ws.onopen    = () => setStatus('live')
    ws.onerror   = () => setStatus('error')
    ws.onclose   = () => {
      wsRef.current = null
      setStatus('idle')
    }
    ws.onmessage = (e: MessageEvent) => {
      try {
        const frame = JSON.parse(e.data as string) as DetectionFrame
        setLastFrame(frame)
      } catch { /* ignore malformed frames */ }
    }
  }, [disconnect])

  useEffect(() => {
    if (!enabled || !cameraId) {
      disconnect()
      setStatus('off')
      setLastFrame(null)
      return
    }
    connect(cameraId)
    return disconnect
  }, [cameraId, enabled, connect, disconnect])

  return { status, lastFrame }
}
