import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { RequireAuth } from '../components/auth/RequireAuth'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { MonitoringPage } from '../pages/monitoring/MonitoringPage'
import { ReportsPage } from '../pages/reports/ReportsPage'
import { AboutPage }   from '../pages/about/AboutPage'
import { LoginPage }   from '../pages/auth/LoginPage'
import { SignupPage }  from '../pages/auth/SignupPage'
import { ConfirmEmailPage } from '../pages/auth/ConfirmEmailPage'
import { ApprovalsPage } from '../pages/admin/ApprovalsPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { AlertsPage }  from '../pages/alerts/AlertsPage'
import { ClipsPage }   from '../pages/clips/ClipsPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RequireAuth><AppShell /></RequireAuth>,
    children: [
      { index: true,          element: <DashboardPage /> },
      { path: 'dashboard',    element: <DashboardPage /> },
      { path: 'monitoring',   element: <MonitoringPage /> },
      { path: 'reports',      element: <ReportsPage /> },
      { path: 'about',        element: <AboutPage /> },
      { path: 'profile',      element: <ProfilePage /> },
      { path: 'alerts',       element: <AlertsPage /> },
      { path: 'pending',      element: <AlertsPage /> },
      { path: 'clips',        element: <ClipsPage /> },
      { path: 'admin/approvals', element: <RequireAuth roles={['admin']}><ApprovalsPage /></RequireAuth> },
    ],
  },
  { path: '/login',         element: <LoginPage /> },
  { path: '/signup',        element: <SignupPage /> },
  { path: '/confirm-email', element: <ConfirmEmailPage /> },
])
