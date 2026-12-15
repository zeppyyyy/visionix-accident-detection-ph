import { useEffect, useRef } from 'react'
import type { DetectionResult, AccidentDetection } from '../../api/detection'

const CLASS_COLOR: Record<string, string> = {
  car:        '#00e5cc',
  motorcycle: '#f59e0b',
  truck:      '#ef4444',
  bus:        '#8b5cf6',
  bicycle:    '#3b82f6',
}
const DEFAULT_COLOR    = '#00e5cc'
const COLLISION_COLOR  = '#ff2d2d'
const COLLISION_FILL   = 'rgba(255, 45, 45, 0.12)'

interface DetectionOverlayProps {
  detections: DetectionResult[]
  frameSize:  [number, number]
  accidents?: AccidentDetection[]
}

export const DetectionOverlay = ({
  detections,
  frameSize,
  accidents = [],
}: DetectionOverlayProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const dpr  = window.devicePixelRatio || 1
    canvas.width  = rect.width  * dpr
    canvas.height = rect.height * dpr

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, rect.width, rect.height)

    if (frameSize[0] === 0 || frameSize[1] === 0) return
    const scaleX = rect.width  / frameSize[0]
    const scaleY = rect.height / frameSize[1]

    // ── Collect bboxes involved in accidents for red highlighting ────────────
    const accidentBboxSet = new Set<string>()
    for (const acc of accidents) {
      for (const v of acc.vehicles) {
        accidentBboxSet.add(v.bbox.join(','))
      }
    }

    // ── Draw collision zones first (behind everything) ───────────────────────
    for (const acc of accidents) {
      const [cx1, cy1, cx2, cy2] = acc.collision_bbox
      const rx = cx1 * scaleX, ry = cy1 * scaleY
      const rw = (cx2 - cx1) * scaleX, rh = (cy2 - cy1) * scaleY

      // Filled zone
      ctx.save()
      ctx.fillStyle = COLLISION_FILL
      ctx.fillRect(rx, ry, rw, rh)

      // Pulsing border (animated by re-render, static frame here)
      ctx.shadowColor = COLLISION_COLOR
      ctx.shadowBlur  = 20
      ctx.strokeStyle = COLLISION_COLOR
      ctx.lineWidth   = 3
      ctx.setLineDash([8, 4])
      ctx.strokeRect(rx, ry, rw, rh)
      ctx.setLineDash([])
      ctx.restore()

      // Label centred on zone
      const zoneTitle = acc.kind === 'sudden_stop' ? 'SUDDEN STOP' : 'COLLISION'
      const label = `⚠ ${zoneTitle} ${Math.round(acc.confidence * 100)}%`
      ctx.font = 'bold 11px/1 monospace'
      const tw = ctx.measureText(label).width
      const lx = rx + rw / 2 - tw / 2 - 6
      const ly = ry + rh / 2 - 10

      ctx.fillStyle   = COLLISION_COLOR
      ctx.globalAlpha = 0.9
      roundRect(ctx, lx, ly, tw + 12, 20, 4)
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.fillStyle = '#fff'
      ctx.font = 'bold 10px/1 monospace'
      ctx.fillText(label, lx + 6, ly + 14)
    }

    // ── Draw per-vehicle bounding boxes ──────────────────────────────────────
    for (const det of detections) {
      const [x1, y1, x2, y2] = det.bbox
      const rx  = x1 * scaleX
      const ry  = y1 * scaleY
      const rw  = (x2 - x1) * scaleX
      const rh  = (y2 - y1) * scaleY
      const inAccident = accidentBboxSet.has(det.bbox.join(','))
      const col = inAccident ? COLLISION_COLOR : (CLASS_COLOR[det.class] ?? DEFAULT_COLOR)

      ctx.save()
      ctx.shadowColor = col
      ctx.shadowBlur  = inAccident ? 18 : 10
      ctx.strokeStyle = col
      ctx.lineWidth   = inAccident ? 3 : 2
      ctx.strokeRect(rx, ry, rw, rh)
      ctx.restore()

      // Corner accents
      const cs = Math.min(rw, rh) * 0.18
      ctx.strokeStyle = col
      ctx.lineWidth   = 3
      ctx.beginPath()
      ctx.moveTo(rx, ry + cs);         ctx.lineTo(rx, ry);          ctx.lineTo(rx + cs, ry)
      ctx.moveTo(rx + rw - cs, ry + rh); ctx.lineTo(rx + rw, ry + rh); ctx.lineTo(rx + rw, ry + rh - cs)
      ctx.stroke()

      // Label
      const speed = det.speed_px_s != null && det.speed_px_s > 1 ? ` · ${Math.round(det.speed_px_s)}px/s` : ''
      const label = det.plate
        ? `${det.class.toUpperCase()} · ${det.plate}${speed}`
        : `${det.class.toUpperCase()} ${Math.round(det.confidence * 100)}%${speed}`
      ctx.font = 'bold 10px/1 monospace'
      const tw = ctx.measureText(label).width
      const ph = 16, pw = tw + 8

      ctx.fillStyle   = col
      ctx.globalAlpha = 0.85
      roundRect(ctx, rx, ry - ph - 2, pw, ph, 3)
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.fillStyle = '#000'
      ctx.fillText(label, rx + 4, ry - 5)
    }
  }, [detections, frameSize, accidents])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  )
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

export default DetectionOverlay
