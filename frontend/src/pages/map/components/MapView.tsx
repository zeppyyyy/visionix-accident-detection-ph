import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { MapCamera, MapIncident, MapZone, CameraStatus, IncidentSeverity } from '../data'

const TILE_URL  = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'

const CAM_COLOR: Record<CameraStatus, string> = {
  online:   '#008080',
  degraded: '#f59e0b',
  offline:  '#ef4444',
}

const INC_BG: Record<IncidentSeverity, string> = {
  critical: '#ef4444',
  warning:  '#f59e0b',
  resolved: '#6b7280',
}

/* ── Marker icon helpers ──────────────────────────────────────────────── */

const LABEL_STYLE =
  'background:rgba(255,255,255,0.97);color:#374151;font-size:9px;font-weight:700;' +
  'padding:2px 7px;border-radius:999px;border:1px solid rgba(0,0,0,0.08);' +
  'box-shadow:0 1px 4px rgba(0,0,0,0.10);white-space:nowrap;letter-spacing:.2px'

const CAMERA_SVG = (color: string) =>
  `<svg width='18' height='18' viewBox='0 0 24 24' fill='${color}'><path d='M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z'/></svg>`

const ALERT_SVG =
  `<svg width='17' height='17' viewBox='0 0 24 24' fill='white'><path d='M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z'/></svg>`

const CHECK_SVG =
  `<svg width='15' height='15' viewBox='0 0 24 24' fill='white'><path d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z'/></svg>`

const cameraIcon = (cam: MapCamera, selected: boolean) => {
  const color = CAM_COLOR[cam.status]
  const size  = selected ? 48 : 40
  const ring  = selected ? `outline:2.5px solid ${color};outline-offset:3px;` : ''
  const shadow = selected
    ? `box-shadow:0 4px 18px rgba(0,0,0,0.18),0 0 0 3px ${color}30`
    : 'box-shadow:0 2px 10px rgba(0,0,0,0.14)'
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:4px">
      <div style="width:${size}px;height:${size}px;background:#fff;border-radius:50%;
        display:flex;align-items:center;justify-content:center;
        ${shadow};${ring};transition:all .18s ease">
        ${CAMERA_SVG(color)}
      </div>
      <div style="${LABEL_STYLE}">${cam.name}</div>
    </div>`
  const w = 72
  return L.divIcon({ className: '', html, iconSize: [w, size + 22], iconAnchor: [w / 2, size / 2] })
}

const incidentIcon = (inc: MapIncident, selected: boolean) => {
  const bg   = INC_BG[inc.severity]
  const size = selected ? 48 : 40
  const shadow = selected
    ? `box-shadow:0 4px 18px rgba(0,0,0,0.18),0 0 0 4px ${bg}30`
    : 'box-shadow:0 2px 10px rgba(0,0,0,0.14)'
  const svg   = inc.severity === 'resolved' ? CHECK_SVG : ALERT_SVG
  const pulse = inc.active && inc.severity === 'critical'
    ? `<div class='marker-ring' style='border-color:${bg};position:absolute;inset:0;border-radius:50%'></div>`
    : ''
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:4px">
      <div style="width:${size}px;height:${size}px;background:${bg};border-radius:50%;
        display:flex;align-items:center;justify-content:center;
        ${shadow};position:relative">
        ${pulse}${svg}
      </div>
      <div style="${LABEL_STYLE}">${inc.time}</div>
    </div>`
  const w = 80
  return L.divIcon({ className: '', html, iconSize: [w, size + 22], iconAnchor: [w / 2, size / 2] })
}

const dispatchIcon = () =>
  L.divIcon({
    className: '',
    html: `<div style="width:12px;height:12px;background:#1a1a1a;border:2.5px solid #008080;border-radius:3px;
      box-shadow:0 0 0 3px rgba(0,128,128,0.2),0 2px 6px rgba(0,0,0,0.35)"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  })

/* ── Animated route — white outline + teal main line ─────────────────── */

const AnimatedRoute = ({
  positions,
  animKey,
}: {
  positions: [number, number][]
  animKey: string
}) => {
  const outlineRef = useRef<L.Polyline>(null)
  const lineRef    = useRef<L.Polyline>(null)

  useEffect(() => {
    const animate = (el: SVGPathElement | null, delay = 0) => {
      if (!el) return
      const len = el.getTotalLength()
      el.style.transition       = 'none'
      el.style.strokeDasharray  = String(len)
      el.style.strokeDashoffset = String(len)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.transition       = `stroke-dashoffset 1.4s cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms`
          el.style.strokeDashoffset = '0'
        })
      })
    }

    requestAnimationFrame(() => {
      animate(outlineRef.current?.getElement() as SVGPathElement | null, 0)
      animate(lineRef.current?.getElement()    as SVGPathElement | null, 40)
    })
  }, [animKey])

  return (
    <>
      {/* White casing — gives the route a clean Google Maps–style outline */}
      <Polyline
        ref={outlineRef}
        positions={positions}
        pathOptions={{ color: '#ffffff', weight: 9, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }}
      />
      {/* Teal main line */}
      <Polyline
        ref={lineRef}
        positions={positions}
        pathOptions={{ color: '#008080', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round' }}
      />
    </>
  )
}

/* ── Responder dot — imperative Leaflet marker, updated via setLatLng ── */

const ResponderDot = ({ position }: { position: [number, number] | null }) => {
  const map       = useMap()
  const markerRef = useRef<L.Marker | null>(null)
  const iconRef   = useRef(
    L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:22px;height:22px">
          <div class="responder-pulse" style="position:absolute;inset:-5px;border-radius:50%;background:rgba(0,128,128,0.18)"></div>
          <div style="width:22px;height:22px;border-radius:50%;background:#fff;border:2.5px solid #008080;
            box-shadow:0 1px 5px rgba(0,0,0,0.16),0 0 0 1px rgba(0,128,128,0.12)"></div>
        </div>`,
      iconSize:   [22, 22],
      iconAnchor: [11, 11],
    }),
  )

  useEffect(() => {
    if (!position) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    if (!markerRef.current) {
      markerRef.current = L.marker(position, { icon: iconRef.current, zIndexOffset: 500 }).addTo(map)
    } else {
      markerRef.current.setLatLng(position)
    }
  }, [position, map])

  // Cleanup on unmount
  useEffect(() => () => { markerRef.current?.remove() }, [])

  return null
}

/* ── Map fly-to controller ──────────────────────────────────────────── */

const MapController = ({ position }: { position: [number, number] | null }) => {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, 17, { duration: 1.1, easeLinearity: 0.25 })
  }, [map, position])
  return null
}

/* ── Map-ready callback ─────────────────────────────────────────────── */

const MapReadyCallback = ({ onReady }: { onReady?: (m: L.Map) => void }) => {
  const map = useMap()
  useEffect(() => { onReady?.(map) }, [map, onReady])
  return null
}

/* ── Props & export ─────────────────────────────────────────────────── */

interface MapViewProps {
  cameras:          MapCamera[]
  incidents:        MapIncident[]
  zones:            MapZone[]
  dispatchCenter:   [number, number]
  focusPosition:    [number, number] | null
  selectedCamera:   string | null
  selectedIncident: string | null
  routeCoords:      [number, number][]
  routeKey:         string
  responderPosition?: [number, number] | null
  onCameraClick:    (id: string) => void
  onIncidentClick:  (id: string) => void
  onMapReady?:      (map: L.Map) => void
}

export const MapView = ({
  cameras, incidents, zones, dispatchCenter,
  focusPosition, selectedCamera, selectedIncident,
  routeCoords, routeKey, responderPosition,
  onCameraClick, onIncidentClick, onMapReady,
}: MapViewProps) => (
  <MapContainer
    center={[14.8335, 120.7310]}
    zoom={16}
    zoomControl={false}
    dragging={true}
    touchZoom={true}
    tap={true}
    tapTolerance={12}
    inertia={true}
    inertiaDeceleration={2400}
    inertiaMaxSpeed={900}
    wheelDebounceTime={40}
    wheelPxPerZoomLevel={80}
    scrollWheelZoom={true}
    className="w-full h-full"
    style={{ background: '#f0f0f0' }}
  >
    <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
    <MapController position={focusPosition} />
    <MapReadyCallback onReady={onMapReady} />

    {/* Zone boundaries — omitted until API provides polygon bounds */}

    {/* Route with white-outline casing, beneath markers */}
    {routeCoords.length > 1 && (
      <AnimatedRoute positions={routeCoords} animKey={routeKey} />
    )}

    {/* Responder tracking dot */}
    {routeCoords.length > 1 && (
      <ResponderDot position={responderPosition ?? null} />
    )}

    {/* Dispatch center */}
    <Marker position={dispatchCenter} icon={dispatchIcon()} />

    {/* Camera markers — only render when lat/lng are present */}
    {cameras.filter((cam) => cam.lat != null && cam.lng != null).map((cam) => (
      <Marker
        key={cam.id}
        position={[cam.lat!, cam.lng!]}
        icon={cameraIcon(cam, selectedCamera === cam.id)}
        eventHandlers={{ click: () => onCameraClick(cam.id) }}
      />
    ))}

    {/* Incident markers — only render when lat/lng are present */}
    {incidents.filter((inc) => inc.lat != null && inc.lng != null).map((inc) => (
      <Marker
        key={inc.id}
        position={[inc.lat!, inc.lng!]}
        icon={incidentIcon(inc, selectedIncident === inc.id)}
        eventHandlers={{ click: () => onIncidentClick(inc.id) }}
      />
    ))}
  </MapContainer>
)

export default MapView
