import { useState, useEffect, useRef } from 'react'
import {
  CloseOutlined,
  AddOutlined,
  CheckCircleOutline,
  ErrorOutline,
  WifiOutlined,
  VisibilityOutlined,
  VisibilityOffOutlined,
} from '@mui/icons-material'
import { addCamera, fetchZones, probeCamera } from '../../api/devices'
import { useDevices } from '../../contexts/DeviceContext'
import { parseStreamUrl } from '../../lib/streamUrl'
import { SegmentedControl } from '../ui/SegmentedControl'
import type { AddCameraPayload, ApiCamera, ApiZone, ProbeRequestPayload, ProbeResult } from '../../types/device'

type Phase = 'form' | 'connecting' | 'success' | 'error'
type Protocol = 'rtsp' | 'http'

const BRANDS: { value: string; label: string }[] = [
  { value: 'auto',      label: 'Auto-detect' },
  { value: 'hikvision', label: 'Hikvision' },
  { value: 'dahua',     label: 'Dahua / Amcrest' },
  { value: 'reolink',   label: 'Reolink' },
  { value: 'tapo',      label: 'TP-Link Tapo / VIGI' },
  { value: 'uniview',   label: 'Uniview' },
  { value: 'axis',      label: 'Axis' },
  { value: 'foscam',    label: 'Foscam' },
  { value: 'other',     label: 'Other / not listed' },
]

const INPUT =
  'w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 text-gray-800 ' +
  'focus:outline-none focus:ring-2 focus:ring-[#008080]/40 focus:border-[#008080]'
const LABEL = 'block text-xs font-semibold text-gray-600 mb-1.5'

export const AddDeviceModal = () => {
  const { isModalOpen, closeModal, refresh, zones: ctxZones } = useDevices()

  const [zones,       setZones]       = useState<ApiZone[]>([])
  const [purok,       setPurok]       = useState('')
  const [customPurok, setCustomPurok] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [protocol,    setProtocol]    = useState<Protocol>('rtsp')
  const [host,        setHost]        = useState('')
  const [port,        setPort]        = useState('')
  const [username,    setUsername]    = useState('')
  const [password,    setPassword]    = useState('')
  const [showPw,      setShowPw]      = useState(false)
  const [brand,       setBrand]       = useState('auto')
  const [path,        setPath]        = useState('')
  const [pasteUrl,    setPasteUrl]    = useState('')
  const [pasteError,  setPasteError]  = useState('')
  const [showAdv,     setShowAdv]     = useState(false)
  const [phase,       setPhase]       = useState<Phase>('form')
  const [errorMsg,    setErrorMsg]    = useState('')
  const [testing,     setTesting]     = useState(false)
  const [probe,       setProbe]       = useState<ProbeResult | null>(null)
  const [added,       setAdded]       = useState<ApiCamera | null>(null)

  const firstInputRef = useRef<HTMLInputElement>(null)

  const isCustom    = purok === '__new__'
  const activePurok = isCustom ? customPurok.trim() : purok

  useEffect(() => {
    if (!isModalOpen) return
    setPhase('form'); setPurok(''); setCustomPurok(''); setDisplayName('')
    setProtocol('rtsp'); setHost(''); setPort(''); setUsername(''); setPassword(''); setShowPw(false)
    setBrand('auto'); setPath(''); setPasteUrl(''); setPasteError(''); setShowAdv(false)
    setErrorMsg(''); setTesting(false); setProbe(null); setAdded(null)
    setTimeout(() => firstInputRef.current?.focus(), 80)
  }, [isModalOpen])

  useEffect(() => {
    if (!isModalOpen) return
    if (ctxZones.length > 0) setZones(ctxZones)
    fetchZones().then(setZones).catch(() => {})
  }, [isModalOpen, ctxZones])

  if (!isModalOpen) return null

  const clearProbe = () => { if (probe) setProbe(null) }

  const buildRequest = (): ProbeRequestPayload | null => {
    if (!host.trim()) return null
    const portNum = port.trim() ? Number(port) : undefined
    if (portNum !== undefined && (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535)) return null
    return {
      protocol,
      host:     host.trim(),
      port:     portNum,
      username: username || undefined,
      password: password || undefined,
      brand:    protocol === 'rtsp' ? brand : undefined,
      path:     path.trim() || undefined,
    }
  }

  const applyPastedUrl = () => {
    const parsed = parseStreamUrl(pasteUrl)
    if (!parsed) { setPasteError('That does not look like a camera URL (rtsp://user:pass@host:554/path).'); return }
    setPasteError('')
    setProtocol(parsed.scheme)
    setHost(parsed.host)
    setPort(parsed.port ? String(parsed.port) : '')
    setUsername(parsed.username)
    setPassword(parsed.password)
    setPath(parsed.path === '/' ? '' : parsed.path)
    setBrand('auto')
    setProbe(null)
  }

  const runTest = async () => {
    const req = buildRequest()
    if (!req) { setProbe({ ok: false, stage: 'input', message: 'Enter the camera’s IP address and a valid port.', hint: '', url_clean: null, width: null, height: null, upgraded_from_sub: false, brand_guess: null, tried: [] }); return }
    setTesting(true); setProbe(null)
    try {
      setProbe(await probeCamera(req))
    } catch (err: unknown) {
      setProbe({ ok: false, stage: 'network', message: err instanceof Error ? err.message : 'Test failed', hint: 'Is the backend running?', url_clean: null, width: null, height: null, upgraded_from_sub: false, brand_guess: null, tried: [] })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = async () => {
    const req = buildRequest()
    if (!req || !activePurok) return
    const payload: AddCameraPayload = {
      ...req,
      display_name: displayName.trim() || activePurok,
      purok_name:   activePurok,
    }
    setPhase('connecting')
    try {
      setAdded(await addCamera(payload))
      await refresh()
      setPhase('success')
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed')
      setPhase('error')
    }
  }

  const handleClose = () => { if (phase !== 'connecting') closeModal() }
  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Escape') handleClose() }

  const canSubmit = !!activePurok && !!host.trim()

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Add Device"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={handleClose} aria-hidden="true" />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden">

        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#008080]/10 flex items-center justify-center">
              <AddOutlined style={{ fontSize: 18 }} className="text-[#008080]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Add Device</h2>
              <p className="text-[10px] text-gray-400">Connect any RTSP or HTTP camera</p>
            </div>
          </div>
          {phase !== 'connecting' && (
            <button type="button" onClick={handleClose} aria-label="Close"
              className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors text-gray-400">
              <CloseOutlined style={{ fontSize: 16 }} />
            </button>
          )}
        </div>

        <div className="px-5 py-5 overflow-y-auto">

          {phase === 'form' && (
            <div className="space-y-4">

              <div>
                <label className={LABEL}>Purok / Zone <span className="text-red-400">*</span></label>
                <select
                  title="Purok or zone" value={purok} onChange={(e) => setPurok(e.target.value)}
                  className={`${INPUT} bg-white appearance-none`}
                >
                  <option value="" disabled>Select a purok…</option>
                  {zones.map((z) => (<option key={z.id} value={z.name}>{z.name}</option>))}
                  <option value="__new__">+ Add new purok…</option>
                </select>
                {isCustom && (
                  <input ref={firstInputRef} type="text" value={customPurok}
                    onChange={(e) => setCustomPurok(e.target.value)} placeholder="e.g. Purok 5"
                    className={`${INPUT} mt-2`} />
                )}
              </div>

              <div>
                <label className={LABEL}>Display name <span className="text-gray-300 font-normal">(optional)</span></label>
                <input ref={!isCustom ? firstInputRef : undefined} type="text" value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Corner cam near plaza"
                  className={INPUT} />
              </div>

              <div>
                <label className={LABEL}>Camera type</label>
                <SegmentedControl
                  options={[{ value: 'rtsp' as Protocol, label: 'RTSP camera' }, { value: 'http' as Protocol, label: 'HTTP / MJPEG' }]}
                  value={protocol}
                  onChange={(v) => { setProtocol(v); clearProbe() }}
                  ariaLabel="Camera type"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className={LABEL}>IP address / host <span className="text-red-400">*</span></label>
                  <input type="text" value={host} onChange={(e) => { setHost(e.target.value); clearProbe() }}
                    placeholder="192.168.1.64" autoCapitalize="off" spellCheck={false}
                    className={`${INPUT} font-mono`} />
                </div>
                <div>
                  <label className={LABEL}>Port</label>
                  <input type="text" inputMode="numeric" value={port}
                    onChange={(e) => { setPort(e.target.value.replace(/\D/g, '')); clearProbe() }}
                    placeholder={protocol === 'rtsp' ? '554' : '80'} className={`${INPUT} font-mono`} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={LABEL}>Username</label>
                  <input type="text" value={username} onChange={(e) => { setUsername(e.target.value); clearProbe() }}
                    autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="admin" className={INPUT} />
                </div>
                <div>
                  <label className={LABEL}>Password</label>
                  <div className="relative">
                    <input type={showPw ? 'text' : 'password'} value={password}
                      onChange={(e) => { setPassword(e.target.value); clearProbe() }}
                      autoComplete="new-password" spellCheck={false} className={`${INPUT} pr-9`} />
                    <button type="button" onClick={() => setShowPw((s) => !s)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showPw ? <VisibilityOffOutlined style={{ fontSize: 18 }} /> : <VisibilityOutlined style={{ fontSize: 18 }} />}
                    </button>
                  </div>
                </div>
              </div>

              {protocol === 'rtsp' && (
                <div>
                  <label className={LABEL}>Brand</label>
                  <select title="Camera brand" value={brand} onChange={(e) => { setBrand(e.target.value); clearProbe() }}
                    className={`${INPUT} bg-white appearance-none`}>
                    {BRANDS.map((b) => (<option key={b.value} value={b.value}>{b.label}</option>))}
                  </select>
                  <p className="mt-1.5 text-[10px] text-gray-400">
                    Auto-detect tries the known paths and always picks the highest-resolution stream.
                  </p>
                </div>
              )}

              <div>
                <button type="button" onClick={() => setShowAdv((s) => !s)}
                  className="text-xs font-semibold text-[#008080] hover:underline">
                  {showAdv ? 'Hide advanced options' : 'Advanced options'}
                </button>
                {showAdv && (
                  <div className="mt-3 space-y-3 rounded-xl bg-gray-50 border border-gray-100 p-3">
                    <div>
                      <label className={LABEL}>Stream path <span className="text-gray-300 font-normal">(optional)</span></label>
                      <input type="text" value={path} onChange={(e) => { setPath(e.target.value); clearProbe() }}
                        placeholder="/Streaming/Channels/101" className={`${INPUT} font-mono bg-white`} />
                      <p className="mt-1 text-[10px] text-gray-400">
                        If you enter a sub-stream path, it is upgraded to the main (HD) stream when possible.
                      </p>
                    </div>
                    <div>
                      <label className={LABEL}>Or paste a full URL</label>
                      <div className="flex gap-2">
                        <input type="text" value={pasteUrl} onChange={(e) => { setPasteUrl(e.target.value); setPasteError('') }}
                          placeholder="rtsp://user:pass@192.168.1.64:554/path" spellCheck={false}
                          className={`${INPUT} font-mono bg-white`} />
                        <button type="button" onClick={applyPastedUrl} disabled={!pasteUrl.trim()}
                          className="shrink-0 px-3 text-xs font-semibold text-[#008080] border border-[#008080]/30 rounded-xl
                            hover:bg-[#008080]/5 disabled:opacity-40 disabled:cursor-not-allowed">
                          Fill fields
                        </button>
                      </div>
                      {pasteError && <p className="mt-1 text-[11px] text-red-500">{pasteError}</p>}
                    </div>
                  </div>
                )}
              </div>

              {probe && (
                <div role="status"
                  className={`rounded-xl border px-3 py-2.5 text-xs ${
                    probe.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
                  }`}>
                  <p className="font-semibold flex items-center gap-1.5">
                    {probe.ok ? <CheckCircleOutline style={{ fontSize: 16 }} /> : <ErrorOutline style={{ fontSize: 16 }} />}
                    {probe.message}
                  </p>
                  {probe.ok && probe.width && (
                    <p className="mt-1">
                      {probe.width}&times;{probe.height} main stream
                      {probe.upgraded_from_sub ? ' (upgraded from a sub-stream)' : ''}
                    </p>
                  )}
                  {probe.hint && <p className="mt-1 opacity-90">{probe.hint}</p>}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={handleClose}
                  className="py-2.5 px-4 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="button" onClick={runTest} disabled={!host.trim() || testing}
                  className="flex-1 py-2.5 text-sm font-semibold text-[#008080] border border-[#008080]/40 rounded-xl
                    hover:bg-[#008080]/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  {testing ? 'Testing…' : 'Test connection'}
                </button>
                <button type="button" onClick={handleSubmit} disabled={!canSubmit || testing}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080] rounded-xl hover:bg-teal-700
                    disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5">
                  <WifiOutlined style={{ fontSize: 16 }} />
                  Add camera
                </button>
              </div>
            </div>
          )}

          {phase === 'connecting' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full border-4 border-[#008080]/20 border-t-[#008080] animate-spin" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Testing connection…</p>
                <p className="text-xs text-gray-400 mt-0.5">Finding the best stream for {host.trim()}</p>
              </div>
            </div>
          )}

          {phase === 'success' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <CheckCircleOutline style={{ fontSize: 56 }} className="text-[#008080]" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Camera connected!</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {displayName.trim() || activePurok} has been added to {activePurok}
                  {added?.width ? ` · ${added.width}×${added.height}` : ''}
                </p>
              </div>
              <button type="button" onClick={handleClose}
                className="mt-1 px-6 py-2 text-sm font-semibold text-white bg-[#008080] rounded-full hover:bg-teal-700 transition-colors">
                Done
              </button>
            </div>
          )}

          {phase === 'error' && (
            <div className="py-8 flex flex-col items-center gap-4">
              <ErrorOutline style={{ fontSize: 56 }} className="text-red-400" />
              <div className="text-center">
                <p className="text-sm font-semibold text-gray-700">Connection failed</p>
                <p className="text-xs text-red-500 mt-1 max-w-[300px] text-center">{errorMsg}</p>
              </div>
              <div className="flex gap-2 w-full">
                <button type="button" onClick={handleClose}
                  className="flex-1 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="button" onClick={() => setPhase('form')}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#008080] rounded-xl hover:bg-teal-700 transition-colors">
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
