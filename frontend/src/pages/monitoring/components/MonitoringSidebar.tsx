import { useState } from 'react'
import { VideocamOutlined, ExpandMore, WarningAmberOutlined } from '@mui/icons-material'
import { useDevices } from '../../../contexts/DeviceContext'
import type { CameraStatus } from '../data'

const STATUS_DOT: Record<CameraStatus, string> = {
  online:   'bg-green-400',
  degraded: 'bg-amber-400',
  offline:  'bg-red-400',
}

interface MonitoringSidebarProps {
  selected:     string | null
  onSelect:     (cam: string | null) => void
  selectedZone: string | null
  onZoneSelect: (zone: string | null) => void
  alertCameraIds?: Set<string>
}

export const MonitoringSidebar = ({
  selected, onSelect, selectedZone, onZoneSelect, alertCameraIds = new Set(),
}: MonitoringSidebarProps) => {
  const { cameras, zones } = useDevices()

  const zoneNames = zones.length > 0
    ? zones.map((z) => z.name)
    : [...new Set(cameras.map((c) => c.zone_name))]

  const [expanded, setExpanded] = useState<Set<string>>(new Set(zoneNames))

  const toggleExpand = (name: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name); else next.add(name)
      return next
    })

  const byZone = (zoneName: string) => cameras.filter((c) => c.zone_name === zoneName)

  const counts = cameras.reduce(
    (acc, c) => {
      const s = (c.status as CameraStatus) in acc ? c.status as CameraStatus : 'online'
      acc[s]++
      return acc
    },
    { online: 0, degraded: 0, offline: 0 } as Record<CameraStatus, number>,
  )

  const alertCount = alertCameraIds.size

  if (cameras.length === 0) {
    return (
      <div className="w-full h-full rounded-xl flex flex-col items-center justify-center
        border border-gray-100 shadow-sm bg-white gap-2">
        <VideocamOutlined style={{ fontSize: 28 }} className="text-gray-200" />
        <p className="text-xs text-gray-400">No cameras added yet</p>
        <p className="text-[10px] text-gray-300">Use "Add Device" to connect cameras</p>
      </div>
    )
  }

  return (
    <div className="w-full h-full rounded-xl flex flex-col overflow-hidden border border-gray-100 shadow-sm bg-white">

      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-gray-100 shrink-0">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-[0.08em]">
            Cameras
          </span>
          <div className="flex items-center gap-2">
            {alertCount > 0 && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-red-500
                bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">
                <WarningAmberOutlined style={{ fontSize: 10 }} />
                {alertCount}
              </span>
            )}
            <span className="text-[10px] font-medium text-gray-400">{cameras.length} total</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-[11px] font-medium text-gray-600">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 shrink-0" />
            {counts.online}
          </span>
          {counts.degraded > 0 && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
              {counts.degraded}
            </span>
          )}
          {counts.offline > 0 && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-red-500">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
              {counts.offline}
            </span>
          )}
        </div>
      </div>

      {/* Zone + camera tree */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 pt-2 min-h-0 scrollbar-thin-minimal">
        {zoneNames.map((zoneName) => {
          const zoneCams       = byZone(zoneName)
          const isExpanded     = expanded.has(zoneName)
          const isZoneSelected = selectedZone === zoneName
          const zoneAlertCount = zoneCams.filter((c) => alertCameraIds.has(c.id)).length

          return (
            <div key={zoneName} className="mb-0.5">
              <div className={`flex items-center rounded-lg transition-colors ${
                isZoneSelected ? 'bg-gray-100' : 'hover:bg-gray-50'
              }`}>
                <button
                  type="button"
                  title={isExpanded ? `Collapse ${zoneName}` : `Expand ${zoneName}`}
                  onClick={() => toggleExpand(zoneName)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors shrink-0"
                >
                  <ExpandMore
                    style={{ fontSize: 16 }}
                    className={`transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onZoneSelect(zoneName === selectedZone ? null : zoneName)}
                  className="flex-1 flex items-center justify-between pr-2 py-1.5 text-left min-w-0"
                >
                  <span className={`text-sm font-semibold truncate ${
                    isZoneSelected ? 'text-gray-900' : 'text-gray-600'
                  }`}>
                    {zoneName}
                  </span>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {zoneAlertCount > 0 && (
                      <span className="text-[9px] font-bold text-red-500 bg-red-50 border
                        border-red-200 rounded-full w-4 h-4 flex items-center justify-center">
                        {zoneAlertCount}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-gray-400 bg-gray-100 rounded-full
                      w-5 h-5 flex items-center justify-center">
                      {zoneCams.length}
                    </span>
                  </div>
                </button>
              </div>

              {isExpanded && (
                <div className="ml-[19px] mt-1 mb-1">
                  {zoneCams.map((cam, idx) => {
                    const isLast     = idx === zoneCams.length - 1
                    const status     = (cam.status as CameraStatus) || 'online'
                    const isSelected = selected === cam.id
                    const hasAlert   = alertCameraIds.has(cam.id)

                    return (
                      <div key={cam.id} className="relative py-0.5">
                        <div className={`absolute left-0 w-0.5 bg-gray-200 ${
                          isLast ? 'top-0 bottom-1/2' : 'inset-y-0'
                        }`} />
                        <div className="absolute left-0 top-1/2 w-3.5 h-0.5 bg-gray-200" />

                        <button
                          type="button"
                          onClick={() => onSelect(cam.id === selected ? null : cam.id)}
                          className={`w-full flex items-center gap-2 pl-5 pr-2 py-1.5 rounded-lg
                            transition-colors text-left ${
                            isSelected
                              ? 'bg-gray-100 text-gray-900'
                              : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                          }`}
                        >
                          <VideocamOutlined style={{ fontSize: 14 }} className="shrink-0" />
                          <span className="text-xs flex-1 truncate font-medium">
                            {cam.display_name || cam.id}
                          </span>
                          {hasAlert && (
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                          )}
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            STATUS_DOT[status] ?? 'bg-green-400'
                          }`} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default MonitoringSidebar
