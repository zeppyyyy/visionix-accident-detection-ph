// src/components/layout/TopBar.tsx
import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  NotificationsOutlined,
  Notifications,
  LightModeOutlined,
  DarkModeOutlined,
  KeyboardArrowDownOutlined,
  SwapHorizOutlined,
  ManageAccountsOutlined,
  AddOutlined,
} from '@mui/icons-material'
import { Searchbar } from './Searchbar'
import { useDevices } from '../../contexts/DeviceContext'

export const TopBar = () => {
  const { openModal } = useDevices()
  const navigate = useNavigate()
  const [darkMode, setDarkMode] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const hasNotif = false

  const profileRef = useRef<HTMLDivElement>(null)
  const notifRef   = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
      if (notifRef.current   && !notifRef.current.contains(e.target as Node))   setNotifOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  return (
    /*
      Mobile:  full-width, left: 1rem, right: 1rem, top: 0.5rem
      Desktop: offset for sidebar, left: 5.25rem, right: 1rem, top: 1rem
      Fixed so it stays above scrollable content.
    */
    <header className="fixed bg-white rounded-xl shadow-sm px-4 lg:px-5 py-3 flex items-center gap-3 z-10
      top-2 left-4 right-4
      lg:top-4 lg:left-[5.25rem] lg:right-4">

      {/* Searchbar */}
      <Searchbar className="w-full" />

      {/* Add Device — hidden on small screens to save space */}
      <button
        type="button"
        onClick={openModal}
        className="hidden sm:flex px-4 py-2 bg-[#008080] text-white text-sm rounded-full hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 items-center gap-1.5"
      >
        <AddOutlined style={{ fontSize: 16 }} />
        Add Device
      </button>

      <div className="flex-1" />

      {/* Notifications */}
      <div className="relative shrink-0" ref={notifRef}>
        <button
          type="button"
          onClick={() => { setNotifOpen(p => !p); setProfileOpen(false) }}
          className="w-9 h-9 lg:w-10 lg:h-10 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors relative"
        >
          {notifOpen
            ? <Notifications style={{ fontSize: 20 }} className="text-[#008080]" />
            : <NotificationsOutlined style={{ fontSize: 20 }} className="text-gray-500" />
          }
          {hasNotif && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
          )}
        </button>

        {notifOpen && (
          <div className="absolute right-0 top-12 w-72 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden z-20">
            <div className="px-4 py-3 border-b border-gray-100">
              <span className="text-sm font-semibold text-gray-700">Notifications</span>
            </div>
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-gray-400">No notifications</p>
            </div>
          </div>
        )}
      </div>

      {/* Dark / Light mode — condensed on small screens */}
      <button
        type="button"
        onClick={() => setDarkMode(p => !p)}
        className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all shrink-0 ${
          darkMode
            ? 'bg-[#1a1a1a] border-[#444] text-white'
            : 'bg-gray-100 border-gray-200 text-gray-600'
        }`}
      >
        {darkMode
          ? <DarkModeOutlined  style={{ fontSize: 16 }} className="text-blue-300" />
          : <LightModeOutlined style={{ fontSize: 16 }} className="text-amber-500" />
        }
        <span className="text-xs font-medium">{darkMode ? 'Dark' : 'Light'}</span>
        <div className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${darkMode ? 'bg-blue-500' : 'bg-gray-300'}`}>
          <div className={`w-3 h-3 rounded-full bg-white transition-transform ${darkMode ? 'translate-x-3' : 'translate-x-0'}`} />
        </div>
      </button>

      {/* User profile */}
      <div className="relative shrink-0" ref={profileRef}>
        <button
          onClick={() => { setProfileOpen(p => !p); setNotifOpen(false) }}
          className="flex items-center gap-2 lg:gap-2.5 px-2 lg:px-3 py-1.5 rounded-full hover:bg-gray-100 transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-[#008080] flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-semibold">JD</span>
          </div>
          <div className="text-left hidden md:block">
            <p className="text-sm font-medium text-gray-700 leading-tight">Juan Dela Cruz</p>
            <p className="text-xs text-gray-400 leading-tight">juan@resq.ph</p>
          </div>
          <KeyboardArrowDownOutlined
            style={{ fontSize: 18 }}
            className={`text-gray-400 transition-transform hidden sm:block ${profileOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {profileOpen && (
          <div className="absolute right-0 top-12 w-52 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden z-20">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-700">John Francis Robles</p>
              <p className="text-xs text-gray-400">johnfranciszuniga.robles@gmail.com</p>
              <span className="inline-block mt-1 text-xs bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full">
                Surveillance
              </span>
            </div>
            <button
              type="button"
              onClick={() => { navigate('/profile'); setProfileOpen(false) }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <ManageAccountsOutlined style={{ fontSize: 18 }} className="text-gray-400" />
              Profile settings
            </button>
            <button type="button" className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
              <SwapHorizOutlined style={{ fontSize: 18 }} className="text-gray-400" />
              Switch account
            </button>
          </div>
        )}
      </div>

    </header>
  )
}

export default TopBar
