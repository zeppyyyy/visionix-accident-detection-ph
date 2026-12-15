import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthError, fetchMe, login as apiLogin, logout as apiLogout, type AuthUser, type Role } from '../api/auth'

interface AuthState {
  user:    AuthUser | null
  loading: boolean
  signIn:  (email: string, password: string) => Promise<AuthUser>
  signOut: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser]       = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch((err) => { if (!(err instanceof AuthError)) setUser(null) })
      .finally(() => setLoading(false))
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await apiLogin(email, password)
    setUser(signedIn)
    return signedIn
  }, [])

  const signOut = useCallback(async () => {
    try { await apiLogout() } finally { setUser(null) }
  }, [])

  const value = useMemo<AuthState>(() => ({
    user,
    loading,
    signIn,
    signOut,
    hasRole: (...roles) => !!user && roles.includes(user.role),
  }), [user, loading, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = (): AuthState => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
