import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorState, Input, Logo } from '../components/ui'
import { useApp } from '../hooks/useApp'

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register'
  const { signIn } = useApp()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (register && data.password !== data.confirm) return setError('The passwords do not match.')
    delete data.confirm
    setBusy(true); setError('')
    try {
      await signIn(mode, data)
      navigate(from ?? '/app', { replace: true })
    } catch (err) {
      setError((err as Error).message); setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex justify-center"><Logo /></Link>
        <Card>
          <h1 className="mb-1 text-xl font-semibold">{register ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mb-5 text-sm text-muted">{register ? 'Start creating in a minute.' : 'Log in to your workspace.'}</p>
          <form onSubmit={submit} className="space-y-4">
            {register && <Input label="Username" name="username" required minLength={3} maxLength={40} pattern="[A-Za-z0-9_.\-]+" autoComplete="username" hint="Letters, numbers, dot, dash or underscore." />}
            <Input label="Email" name="email" type="email" required autoComplete="email" />
            <Input label="Password" name="password" type="password" required maxLength={128} minLength={register ? 8 : 1}
              autoComplete={register ? 'new-password' : 'current-password'} hint={register ? 'At least 8 characters, with a letter and a number.' : undefined} />
            {register && <Input label="Confirm password" name="confirm" type="password" required autoComplete="new-password" />}
            {error && <ErrorState message={error} />}
            <Button type="submit" busy={busy} className="w-full">{register ? 'Create account' : 'Log in'}</Button>
          </form>
        </Card>
        <p className="mt-4 text-center text-sm text-muted">
          {register ? 'Already have an account? ' : 'New here? '}
          <Link className="text-link underline" to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link>
        </p>
      </div>
    </div>
  )
}
