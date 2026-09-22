import { useState, useEffect, useRef } from 'react'
import {
  CloseOutlined,
  AddOutlined,
  CheckCircleOutline,
  ErrorOutline,
  WifiOutlined,
} from '@mui/icons-material'
import { addCamera, fetchZones } from '../../api/devices'
import { useDevices } from '../../contexts/DeviceContext'
import type { ApiZone } from '../../types/device'

type Phase = 'form' | 'connecting' | 'success' | 'error'

const URL_PATTERN = /^(rtsp|http|https):\/\/.+/i

export const AddDeviceModal = () => {
  const { isModalOpen, closeModal, refresh, zones: ctxZones } = useDevices()

  const [zones,      setZones]      = useState<ApiZone[]>([])
  const [purok,      setPurok]      = useState('')
  const [customPurok,setCustomPurok]= useState('')
  const [streamUrl,  setStreamUrl]  = useState('')
  const [displayName,setDisplayName]= useState('')
  const [phase,      setPhase]      = useState<Phase>('form')
  const [errorMsg,   setErrorMsg]   = useState('')
  const [urlError,   setUrlError]   = useState('')

  const firstInputRef = useRef<HTMLInputElement>(null)

  const isCustom = purok === '__new__'
  const activePurok = isCustom ? customPurok.trim() : purok

  // Reset form only when the modal opens
  useEffect(() => {
    if (!isModalOpen) return
    setPhase('form')
    setPurok('')
    setCustomPurok('')
    setStreamUrl('')
    setDisplayName('')
    setUrlError('')
    setErrorMsg('')
    setTimeout(() => firstInputRef.current?.focus(), 80)
  }, [isModalOpen])

  // Keep zone list in sync without resetting form fields
  useEffect(() => {
    if (!isModalOpen) return
    if (ctxZones.length > 0) setZones(ctxZones)
    fetchZones().then(setZones).catch(() => {})
  }, [isModalOpen, ctxZones])

  if (!isModalOpen) return null

  const validateUrl = (val: string) => {
    if (!val) { setUrlError('Stream URL is required'); return false }
    if (!URL_PATTERN.test(val)) { setUrlError('Must start with rtsp://, http://, or https://'); return false }
    setUrlError('')
    return true
  }

  const handleSubmit = async () => {
    const okUrl = validateUrl(streamUrl)
    if (!okUrl) return
    if (!activePurok) return

    setPhase('connecting')
    try {
      await addCamera({
        display_name: displayName.trim() || activePurok,
        purok_name:   activePurok,
        stream_url:   streamUrl.trim(),
      })
      await refresh()
      setPhase('success')
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed')
      setPhase('error')
    }
  }

  const handleClose = () => {
    if (phase === 'connecting') return
    closeModal()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') handleClose()
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Add Device"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#008080]/10 flex items-center justify-center">
              <AddOutlined style={{ fontSize: 18 }} className="text-[#008080]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Add Device</h2>
              <p className="text-[10px] text-gray-400">Connect a new CCTV camera</p>
            </div>
          </div>
          {phase !== 'connecting' && (
            <button
              type="button"
              onClick={handleClose}
              className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors text-gray-400"
              aria-label="Close"
            >
              <CloseOutlined style={{ fontSize: 16 }} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="px-5 py-5">

          {/* ── FORM phase ── */}
          {phase === 'form' && (
            <div className="space-y-4">

              {/* Purok / Zone */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Purok / Zone <span className="text-red-400">*</span>
                </label>
                <select
                  title="Purok or zone"
                  value={purok}
                  onChange={(e) => setPurok(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 text-gray-800
                    focus:outline-none focus:ring-2 focus:ring-[#008080]/40 focus:border-[#008080]
                    bg-white appearance-none"
                >
                  <option value="" disabled>Select a purok…</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.name}>{z.name}</option>
                  ))}
                  <option value="__new__">+ Add new purok…</option>
                </select>

                {isCustom && (
                  <input
                    ref={firstInputRef}
                    type="text"
                    value={customPurok}
                    onChange={(e) => setCustomPurok(e.target.value)}
                    placeholder="e.g. Purok 5"
                    className="mt-2 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5
                      focus:outline-none focus:ring-2 focus:ring-[#008080]/40 focus:border-[#008080]"
                  />
                )}
              </div>

              {/* Display name (optional) */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Display name <span className="text-gray-300 font-normal">(optional)</span>
                </label>
                <input
                  ref={!isCustom ? firstInputRef : undefined}
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Corner cam near plaza"
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5
                    focus:outline-none focus:ring-2 focus:ring-[#008080]/40 focus:border-[#008080]"
                />
              </div>

              {/* Stream URL */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Stream URL <span className="text-red-400">*</span>
                </label>
                <input
                  type="url"
                  value={streamUrl}
                  onChange={(e) => { setStreamUrl(e.target.value); if (urlError) validateUrl(e.target.value) }}
                  onBlur={() => streamUrl && validateUrl(streamUrl)}
                  placeholder="http://192.168.x.x:81/stream  or  rtsp://…"
                  className={`w-full text-sm border rounded-xl px-3 py-2.5 font-mono
                    focus:outline-none focus:ring-2 focus:border-[#008080] ${
                    urlError
                      ? 'border-red-300 focus:ring-red-200'
                      : 'border-gray-200 focus:ring-[#008080]/40'
                  }`}
                />
                {urlError && (
                  <p className="mt-1 text-[11px] text-red-500 flex items-center gap-1">
                    <ErrorOutline style={{ fontSize: 12 }} />
                    {urlError}
                  </p>
                )}
                <p className="mt-1.5 text-[10px] text-gray-400">
                  Supports RTSP and HTTP/HTTPS streams
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-600 border border-gray-200
                    rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!activePurok || !streamUrl}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080]
                    rounded-xl hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed
                    transition-colors flex items-center justify-center gap-1.5"
                >
                  <WifiOutlined style={{ fontSize: 16 }} />
                  Connect
                </button>
              </div>
            </div>
          )}

          {/* ── CONNECTING phase ── */}
          {phase === 'connecting' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full border-4 border-[#008080]/20 border-t-[#008080]
                animate-spin" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Testing connection…</p>
                <p className="text-xs text-gray-400 mt-0.5 font-mono truncate max-w-[280px]">
                  {streamUrl}
                </p>
              </div>
            </div>
          )}

          {/* ── SUCCESS phase ── */}
          {phase === 'success' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <CheckCircleOutline style={{ fontSize: 56 }} className="text-[#008080]" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Camera connected!</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {displayName.trim() || activePurok} has been added to {activePurok}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="mt-1 px-6 py-2 text-sm font-semibold text-white bg-[#008080]
                  rounded-full hover:bg-teal-700 transition-colors"
              >
                Done
              </button>
            </div>
          )}

          {/* ── ERROR phase ── */}
          {phase === 'error' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <ErrorOutline style={{ fontSize: 56 }} className="text-red-400" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Connection failed</p>
                <p className="text-xs text-red-400 mt-0.5 max-w-[280px] text-center">{errorMsg}</p>
              </div>
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-600 border border-gray-200
                    rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('form')}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080]
                    rounded-xl hover:bg-teal-700 transition-colors"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default AddDeviceModal
