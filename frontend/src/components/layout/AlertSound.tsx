import { useEffect, useRef } from 'react'
import { fetchPendingAccidents } from '../../api/accidents'

const POLL_MS = 10_000
const BEEP_MS = 900

// Repeats a tone while any accident is awaiting review; silent once every pending accident is reviewed.
// Browsers only allow audio after a user gesture, so the first click on the page unlocks it.
export const AlertSound = () => {
  const ctxRef   = useRef<AudioContext | null>(null)
  const beepRef  = useRef<number | null>(null)

  useEffect(() => {
    const unlock = () => {
      try {
        if (!ctxRef.current) ctxRef.current = new AudioContext()
        void ctxRef.current.resume()
      } catch {
        // audio unavailable in this browser
      }
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  useEffect(() => {
    const beep = () => {
      const ctx = ctxRef.current
      if (!ctx || ctx.state !== 'running') return
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = 1000
      gain.gain.value = 0.9
      osc.connect(gain).connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.4)
    }
    const stopBeeping = () => {
      if (beepRef.current !== null) {
        window.clearInterval(beepRef.current)
        beepRef.current = null
      }
    }
    const check = async () => {
      try {
        const pending = await fetchPendingAccidents(1)
        if (!Array.isArray(pending)) return
        if (pending.length > 0) {
          if (beepRef.current === null) {
            beep()
            beepRef.current = window.setInterval(beep, BEEP_MS)
          }
        } else {
          stopBeeping()
        }
      } catch {
        // offline or signed out: stay quiet
      }
    }
    void check()
    const poll = window.setInterval(check, POLL_MS)
    return () => {
      window.clearInterval(poll)
      stopBeeping()
    }
  }, [])

  return null
}

export default AlertSound
