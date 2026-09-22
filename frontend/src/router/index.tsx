// src/router/index.tsx  (or wherever your routes are defined)
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { MonitoringPage } from '../pages/monitoring/MonitoringPage'
import { AgentPage }   from '../pages/agent/AgentPage'
import { ReportsPage } from '../pages/reports/ReportsPage'
import { AboutPage }   from '../pages/about/AboutPage'
import { LoginPage }   from '../pages/auth/LoginPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { AlertsPage }  from '../pages/alerts/AlertsPage'
import { ClipsPage }   from '../pages/clips/ClipsPage'

export const router = createBrowserRouter([
  {
    // AppShell is the persistent wrapper — mounts once and never unmounts
    path: '/',
    element: <AppShell />,
    children: [
      { index: true,          element: <DashboardPage /> },
      { path: 'dashboard',    element: <DashboardPage /> },
      { path: 'monitoring',   element: <MonitoringPage /> },
      { path: 'agent',        element: <AgentPage /> },
      { path: 'reports',      element: <ReportsPage /> },
      { path: 'about',        element: <AboutPage /> },
      { path: 'profile',      element: <ProfilePage /> },
      { path: 'alerts',       element: <AlertsPage /> },
      { path: 'pending',      element: <AlertsPage /> },
      { path: 'clips',        element: <ClipsPage /> },
    ],
  },
  // Login is outside AppShell so it has no sidebar/header
  {
    path: '/login',
    element: <LoginPage />,
  },
])