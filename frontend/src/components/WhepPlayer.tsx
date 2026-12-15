import { useEffect, useRef } from 'react'

interface WhepPlayerProps {
  whepUrl:     string
  className?:  string
  onLoadStart?: () => void
  onLoad?:      () => void
  onError?:     () => void
}

/** Low-latency live view via WHEP (WebRTC-HTTP Egress Protocol), as served by MediaMTX. */
export const WhepPlayer = ({ whepUrl, className = '', onLoadStart, onLoad, onError }: WhepPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let cancelled = false
    let pc: RTCPeerConnection | null = null
    let resourceUrl: string | null = null

    const connect = async () => {
      onLoadStart?.()
      try {
        // STUN lets both this browser and MediaMTX discover their public,
        // NAT-mapped address -- without it, ICE only has LAN-host candidates,
        // so a viewer off the camera's local subnet can never get media
        // (signaling still succeeds either way, since that's plain HTTP).
        pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
        pc.addTransceiver('video', { direction: 'recvonly' })
        pc.addTransceiver('audio', { direction: 'recvonly' })

        pc.ontrack = (event) => {
          if (videoRef.current && videoRef.current.srcObject !== event.streams[0]) {
            videoRef.current.srcObject = event.streams[0]
            onLoad?.()
          }
        }
        pc.onconnectionstatechange = () => {
          if (pc?.connectionState === 'failed' || pc?.connectionState === 'closed') onError?.()
        }

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await new Promise<void>((resolve) => {
          if (pc!.iceGatheringState === 'complete') { resolve(); return }
          const check = () => { if (pc!.iceGatheringState === 'complete') { pc!.removeEventListener('icegatheringstatechange', check); resolve() } }
          pc!.addEventListener('icegatheringstatechange', check)
        })
        if (cancelled) return

        const res = await fetch(whepUrl, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/sdp' },
          body: pc.localDescription!.sdp,
        })
        if (!res.ok) throw new Error(`WHEP POST failed: ${res.status}`)
        resourceUrl = res.headers.get('Location')
        const answerSdp = await res.text()
        if (cancelled) return
        await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })
      } catch {
        if (!cancelled) onError?.()
      }
    }

    void connect()

    return () => {
      cancelled = true
      pc?.close()
      if (resourceUrl) {
        // Our backend's Location is always same-origin (relative or absolute), so fetch()
        // resolves it correctly on its own — no need to construct a URL object from it.
        fetch(resourceUrl, { method: 'DELETE', credentials: 'same-origin' }).catch(() => { /* best-effort cleanup */ })
      }
    }
  }, [whepUrl])

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={className}
    />
  )
}

export default WhepPlayer
