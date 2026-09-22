import { AddOutlined, RemoveOutlined, MyLocationOutlined } from '@mui/icons-material'
import type L from 'leaflet'

interface MapControlsProps {
  leafletMap: L.Map | null
}

/*
  Touch targets:
    Mobile  (< lg): 44×44 px — meets Apple HIG / Material minimum for touch
    Desktop (≥ lg): 36×36 px — tighter, mouse-friendly
*/
const BTN_BASE = 'flex items-center justify-center text-gray-500 hover:text-gray-800 active:bg-gray-100 transition-colors'
const BTN = `${BTN_BASE} w-11 h-11 lg:w-9 lg:h-9`

export const MapControls = ({ leafletMap }: MapControlsProps) => (
  <div className="flex flex-col bg-white rounded-xl border border-gray-200/80 overflow-hidden
    shadow-[0_2px_10px_rgba(0,0,0,0.10),0_1px_3px_rgba(0,0,0,0.06)]">

    <button
      type="button"
      title="Zoom in"
      onClick={() => leafletMap?.zoomIn()}
      className={`${BTN} border-b border-gray-100 hover:bg-gray-50`}
    >
      <AddOutlined style={{ fontSize: 18 }} />
    </button>

    <button
      type="button"
      title="Zoom out"
      onClick={() => leafletMap?.zoomOut()}
      className={`${BTN} border-b border-gray-100 hover:bg-gray-50`}
    >
      <RemoveOutlined style={{ fontSize: 18 }} />
    </button>

    <button
      type="button"
      title="Recenter map"
      onClick={() => leafletMap?.flyTo([14.8335, 120.7310], 16, { duration: 0.9, easeLinearity: 0.25 })}
      className={`${BTN} hover:bg-gray-50`}
    >
      <MyLocationOutlined style={{ fontSize: 16 }} />
    </button>

  </div>
)

export default MapControls
