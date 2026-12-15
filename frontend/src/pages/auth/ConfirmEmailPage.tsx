import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthError, confirmEmail } from '../../api/auth'
import { AuthShell, ErrorNote } from './AuthShell'

type Result =
  | { kind: 'loading' }
  | { kind: 'responder' }
  | { kind: 'admin' }
  | { kind: 'error'; message: string }

export const ConfirmEmailPage = () => {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [result, setResult] = useState<Result>({ kind: 'loading' })

  useEffect(() => {
    if (!token) {
      setResult({ kind: 'error', message: 'This link is missing its confirmation code.' })
      return
    }
    confirmEmail(token)
      .then((r) => setResult(r.role === 'admin' ? { kind: 'admin' } : { kind: 'responder' }))
      .catch((err) => setResult({
        kind: 'error',
        message: err instanceof AuthError ? err.message : 'Could not confirm your email. Try again.',
      }))
  }, [token])

  if (result.kind === 'loading') {
    return (
      <AuthShell title="Confirming your email" subtitle="One moment…">
        <div className="flex justify-center py-4">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-gray-500" />
        </div>
      </AuthShell>
    )
  }

  if (result.kind === 'error') {
    return (
      <AuthShell title="Link not valid" subtitle="This confirmation link can't be used.">
        <ErrorNote>{result.message}</ErrorNote>
        <Link to="/signup" className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-gray-100
          text-[17px] font-semibold text-gray-900">Create a new account</Link>
      </AuthShell>
    )
  }

  if (result.kind === 'admin') {
    return (
      <AuthShell title="Email confirmed" subtitle="Your administrator request is waiting for approval.">
        <p className="text-[15px] leading-relaxed text-gray-600">
          An existing administrator must approve your access before you can sign in. You'll be able to sign in once it's approved.
        </p>
        <Link to="/login" className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-gray-100
          text-[17px] font-semibold text-gray-900">Back to sign in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="You're all set" subtitle="Your email is confirmed.">
      <Link to="/login" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#008080]
        text-[17px] font-semibold text-white transition active:scale-[0.98] hover:bg-teal-700">Sign in</Link>
    </AuthShell>
  )
}

export default ConfirmEmailPage
