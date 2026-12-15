const BASE = import.meta.env.VITE_API_URL ?? ''

export type Role = 'admin' | 'responder'

export interface AuthUser {
  id:     number
  email:  string
  role:   Role
  status: string
}

export class AuthError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api/v1/auth${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null) as { detail?: unknown } | null
  if (!res.ok) {
    const detail = body?.detail
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail) && detail[0]?.msg
        ? String(detail[0].msg).replace(/^Value error, /, '')
        : 'Something went wrong. Please try again.'
    throw new AuthError(message, res.status)
  }
  return body as T
}

export const fetchMe = () => request<AuthUser>('/me')

export const login = (email: string, password: string) =>
  request<AuthUser>('/login', { method: 'POST', body: JSON.stringify({ email, password }) })

export const logout = () => request<void>('/logout', { method: 'POST' })

export const signup = (email: string, password: string, role: Role) =>
  request<{ message: string }>('/signup', { method: 'POST', body: JSON.stringify({ email, password, role }) })

export const confirmEmail = (token: string) =>
  request<{ status: string; role: Role }>(`/confirm?token=${encodeURIComponent(token)}`)

export const fetchPendingAdmins = () => request<AuthUser[]>('/users')

export const approveAdmin = (id: number) =>
  request<AuthUser>(`/users/${id}/approve`, { method: 'POST' })

export const disableUser = (id: number) =>
  request<AuthUser>(`/users/${id}/disable`, { method: 'POST' })
