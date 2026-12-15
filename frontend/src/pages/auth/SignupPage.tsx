import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthError, signup, type Role } from '../../api/auth'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import { AuthShell, ErrorNote, Field, PrimaryButton } from './AuthShell'

const MIN_PASSWORD = 8
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'responder', label: 'Emergency Responder' },
  { value: 'admin',     label: 'Administrator' },
]

const ROLE_NOTE: Record<Role, string> = {
  responder: 'You can sign in as soon as you confirm your email.',
  admin:     'Administrator access starts after an existing administrator approves your request.',
}

export const SignupPage = () => {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [role, setRole]         = useState<Role>('responder')
  const [error, setError]       = useState<{ message: string; exists?: boolean } | null>(null)
  const [sentTo, setSentTo]     = useState<string | null>(null)
  const [busy, setBusy]         = useState(false)

  const emailOk    = EMAIL_RE.test(email.trim())
  const passwordOk = password.length >= MIN_PASSWORD
  const matches    = confirm === password
  const canSubmit  = emailOk && passwordOk && matches && !busy

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setError(null)
    setBusy(true)
    try {
      await signup(email.trim(), password, role)
      setSentTo(email.trim().toLowerCase())
    } catch (err) {
      if (err instanceof AuthError) {
        setError({ message: err.message, exists: err.status === 409 })
      } else {
        setError({ message: 'Could not reach the server. Check your connection.' })
      }
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a confirmation link to ${sentTo}.`}>
        <p className="text-[15px] leading-relaxed text-gray-600">
          Open the link on this device to finish creating your account. The link expires in 24 hours.
        </p>
        <Link to="/login" className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-gray-100
          text-[17px] font-semibold text-gray-900 transition active:scale-[0.98]">
          Back to sign in
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Create account" subtitle="Use your own email address.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <span className="mb-2 block text-[13px] font-medium text-gray-500">Role</span>
          <SegmentedControl options={ROLE_OPTIONS} value={role} onChange={setRole} ariaLabel="Role" className="w-full" />
          <span className="mt-2 block text-xs text-gray-400">{ROLE_NOTE[role]}</span>
        </div>

        <Field id="email" label="Email" type="email" inputMode="email" autoComplete="email"
          value={email} onChange={setEmail}
          hint={email && !emailOk ? 'Enter a valid email address.' : undefined} />

        <Field id="password" label="Password" type="password" autoComplete="new-password"
          value={password} onChange={setPassword}
          hint={`At least ${MIN_PASSWORD} characters.`} />

        <Field id="confirm" label="Repeat password" type="password" autoComplete="new-password"
          value={confirm} onChange={setConfirm}
          hint={confirm && !matches ? 'The passwords do not match.' : undefined} />

        {error && (
          <ErrorNote>
            {error.message}{' '}
            {error.exists && <Link to="/login" className="font-semibold underline">Sign in</Link>}
          </ErrorNote>
        )}
        <PrimaryButton disabled={!canSubmit}>{busy ? 'Creating account…' : 'Create account'}</PrimaryButton>
      </form>
      <p className="mt-6 text-center text-[15px] text-gray-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#008080] hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  )
}

export default SignupPage
