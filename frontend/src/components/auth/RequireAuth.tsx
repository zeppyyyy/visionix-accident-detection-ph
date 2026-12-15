import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import type { Role } from '../../api/auth'

const Spinner = () => (
  <div className="flex min-h-screen items-center justify-center">
    <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-gray-500" />
  </div>
)

export const RequireAuth = ({ children, roles }: { children: ReactNode; roles?: Role[] }) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        <p className="text-base font-semibold text-gray-900">This page is for administrators</p>
        <p className="mt-1 max-w-xs text-sm text-gray-500">Your responder account can use the dashboard, monitoring, alerts and clips.</p>
      </div>
    )
  }
  return <>{children}</>
}
