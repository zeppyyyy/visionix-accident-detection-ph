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
  const [retryKey,    setRetryKey]    = useState(0)
  const [broken,      setBroken]      = useState(false)   // true on any error, even with no capture fallback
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
    lastFrameAt.current = 0
    setUsedCapture(false)
    setCaptureSrc('')
    setBroken(false)
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
  }, [streamUrl])

  // The backend's camera status isn't a reliable signal here — this feed's own <img>
  // connection can drop for its own reasons without that status ever changing, and
  // once broken it never retries on its own (capture-polling mode never goes back to
  // the real stream; with no capture fallback available it just stays dead). So retry
  // on a timer whenever the feed is actually stuck, independent of any status prop.
  useEffect(() => {
    if (!broken) return
    const id = setInterval(() => {
      setBroken(false)
      setUsedCapture(false)
      setCaptureSrc('')
      setRetryKey((k) => k + 1)
    }, 8000)
    return () => clearInterval(id)
  }, [broken])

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
    if (broken) return
    setBroken(true)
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
      key={retryKey}
      src={streamUrl}
      alt={alt}
      className={className}
      onError={handleStreamError}
    />
  )
}

export default CameraFeed
