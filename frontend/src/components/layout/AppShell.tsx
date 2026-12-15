// src/components/layout/AppShell.tsx
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import TopBar from './TopBar'
import { DeviceProvider } from '../../contexts/DeviceContext'
import { DetectionProvider } from '../../contexts/DetectionContext'
import { AddDeviceModal } from '../modals/AddDeviceModal'
import { AccidentAlert } from '../AccidentAlert'
import { AlertSound } from './AlertSound'

export const AppShell = () => {
  return (
    <DeviceProvider>
      <DetectionProvider>
      <div className="min-h-screen w-full flex">

        <Sidebar />

        {/*
          Desktop: ml-20 offset for the fixed sidebar (w-16 at left-2 = 72px, rounded up to 5rem).
          Mobile:  ml-0 — sidebar is a bottom nav; content fills full width.
          Bottom padding on mobile reserves space above the fixed bottom nav bar (h-14 = 3.5rem).
        */}
        <main className="ml-0 lg:ml-20 flex-1 overflow-y-auto pr-4 pl-4 lg:pl-0 pt-[calc(4rem_+_env(safe-area-inset-top)_+_0.5rem)] lg:pt-4 pb-[calc(70px_+_env(safe-area-inset-bottom))] lg:pb-4">
          <TopBar />
          {/* pt-20 on desktop keeps content below the fixed TopBar (≈ top:1rem + height:4rem ≈ 5rem) */}
          <div className="pt-0 lg:pt-20">
            <Outlet />
          </div>
        </main>

      </div>

      <AddDeviceModal />
      <AccidentAlert />
      <AlertSound />
      </DetectionProvider>
    </DeviceProvider>
  )
}

export default AppShell
