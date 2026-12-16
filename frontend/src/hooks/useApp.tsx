import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError } from '../services/api'
import type { Prefs, Status, User } from '../types'

type Toast = { id: number; text: string; bad?: boolean }
type App = {
  user: User | null; loading: boolean; bootError: string; prefs: Prefs; status: Status | null
  signIn: (path: 'login' | 'register', body: object) => Promise<void>
  signOut: () => Promise<void>
  setUser: (u: User | null) => void
  savePrefs: (p: Prefs) => Promise<void>
  toast: (text: string, bad?: boolean) => void
}
const DEFAULTS: Prefs = { preferred_language: 'English', preferred_platform: 'instagram', preferred_tone: 'energetic', theme: 'dark' }
const Ctx = createContext<App>(null!)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [bootError, setBootError] = useState('')
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS)
  const [status, setStatus] = useState<Status | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, bad }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 6000 : 3000)
  }, [])

  const loadAccount = useCallback(async () => {
    const [p, s] = await Promise.all([api<Prefs>('/settings'), api<Status>('/status')])
    setPrefs(p); setStatus(s)
  }, [])

  useEffect(() => {
    api<User>('/auth/me')
      .then(async (u) => { await loadAccount(); setUser(u) })
      .catch((e: ApiError) => { if (e.status !== 401) setBootError(e.message) })
      .finally(() => setLoading(false))
    const out = () => setUser(null)
    window.addEventListener('cm:logout', out)
    return () => window.removeEventListener('cm:logout', out)
  }, [loadAccount])

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const theme = !user ? 'dark' : prefs.theme === 'system' ? (media.matches ? 'light' : 'dark') : prefs.theme
      document.documentElement.dataset.theme = theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [prefs.theme, user])

  const signIn = async (path: 'login' | 'register', body: object) => {
    const data = await api<{ user: User }>(`/auth/${path}`, { body })
    await loadAccount()
    setUser(data.user)
  }
  const signOut = async () => {
    try { await api('/auth/logout', { method: 'POST' }); setUser(null) }
    catch (e) { toast((e as Error).message, true) }
  }
  const savePrefs = async (p: Prefs) => setPrefs(await api<Prefs>('/settings', { method: 'PUT', body: p }))

  return (
    <Ctx.Provider value={{ user, loading, bootError, prefs, status, signIn, signOut, setUser, savePrefs, toast }}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 left-4 z-60 flex flex-col items-end gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto max-w-sm rounded-xl border bg-raised px-4 py-3 text-sm shadow-xl ${t.bad ? 'border-danger text-danger' : 'border-ok'}`}>{t.text}</div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
