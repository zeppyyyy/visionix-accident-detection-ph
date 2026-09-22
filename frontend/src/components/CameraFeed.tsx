import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

interface CameraFeedProps {
  streamUrl:  string | undefined
  alt?:       string
  className?: string
}

// Minimum ms between capture frames — prevents flooding the ESP32-CAM
const MIN_FRAME_MS = 100

function deriveCapture(streamUrl: string): string | null {
  try {
    const u = new URL(streamUrl)
    return `${u.protocol}//${u.hostname}/capture`
  } catch {
    return null
  }
}

export const CameraFeed = ({ streamUrl, alt = 'camera feed', className = '' }: CameraFeedProps) => {
  const [usedCapture, setUsedCapture] = useState(false)
  const [captureSrc,  setCaptureSrc]  = useState('')
  const failedOnce   = useRef(false)
  const lastFrameAt  = useRef(0)
  const timerRef     = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef   = useRef(true)

  const captureUrl = useMemo(
    () => (streamUrl ? deriveCapture(streamUrl) : null),
    [streamUrl],
  )

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Reset state whenever the stream URL changes
  useEffect(() => {
    failedOnce.current = false
    lastFrameAt.current = 0
    setUsedCapture(false)
    setCaptureSrc('')
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
  }, [streamUrl])

  // Kick off the first capture frame when switching to capture mode
  useEffect(() => {
    if (!usedCapture || !captureUrl) return
    setCaptureSrc(`${captureUrl}?t=${Date.now()}`)
  }, [usedCapture, captureUrl])

  // Called after each frame renders — immediately queues the next one
  const requestNextFrame = useCallback(() => {
    if (!captureUrl || !mountedRef.current) return
    const elapsed = Date.now() - lastFrameAt.current
    const delay   = Math.max(0, MIN_FRAME_MS - elapsed)
    timerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        lastFrameAt.current = Date.now()
        setCaptureSrc(`${captureUrl}?t=${Date.now()}`)
      }
    }, delay)
  }, [captureUrl])

  const handleStreamError = () => {
    if (failedOnce.current) return
    failedOnce.current = true
    if (captureUrl) setUsedCapture(true)
  }

  const handleCaptureLoad = () => {
    requestNextFrame()
  }

  if (!streamUrl) return null

  if (usedCapture && captureSrc) {
    return (
      <img
        src={captureSrc}
        alt={alt}
        className={className}
        onLoad={handleCaptureLoad}
      />
    )
  }

  return (
    <img
      src={streamUrl}
      alt={alt}
      className={className}
      onError={handleStreamError}
    />
  )
}

export default CameraFeed
