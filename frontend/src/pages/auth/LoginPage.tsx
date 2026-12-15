import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthError } from '../../api/auth'
import { useAuth } from '../../contexts/AuthContext'
import { AuthShell, ErrorNote, Field, PrimaryButton } from './AuthShell'

export const LoginPage = () => {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState<string | null>(null)
  const [busy, setBusy]         = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Could not reach the server. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Use your Visionix account email and password.">
      <form onSubmit={submit} className="space-y-5">
        <Field id="email" label="Email" type="email" inputMode="email" autoComplete="email"
          value={email} onChange={setEmail} />
        <Field id="password" label="Password" type="password" autoComplete="current-password"
          value={password} onChange={setPassword} />
        {error && <ErrorNote>{error}</ErrorNote>}
        <PrimaryButton disabled={busy || !email || !password}>{busy ? 'Signing in…' : 'Sign in'}</PrimaryButton>
      </form>
      <p className="mt-6 text-center text-[15px] text-gray-500">
        New to Visionix?{' '}
        <Link to="/signup" className="font-medium text-[#008080] hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  )
}

export default LoginPage
