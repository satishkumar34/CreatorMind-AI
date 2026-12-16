import { useState, type FormEvent } from 'react'
import { Button, Card, Input, Modal, PageTitle, Select } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { api } from '../services/api'
import { LANGUAGES, PLATFORMS, TONES } from '../services/content'
import type { User } from '../types'

export default function Settings() {
  const { user, setUser, prefs, savePrefs, signOut, status, toast } = useApp()
  const [draft, setDraft] = useState(prefs)
  const [name, setName] = useState(user!.username)
  const [busy, setBusy] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function act(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key)
    try { await fn(); toast(done); return true }
    catch (e) { toast((e as Error).message, true); return false }
    finally { setBusy('') }
  }
  const data = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) }

  return (
    <>
      <PageTitle title="Settings" sub="Your profile, defaults and account." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Profile</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act('profile', async () => setUser(await api<User>('/auth/profile', { method: 'PUT', body: { username: name } })), 'Profile saved') }}>
            <Input label="Username" required minLength={3} maxLength={40} pattern="[A-Za-z0-9_.\-]+" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Email" value={user!.email} disabled />
            <p className="text-xs text-muted">Member since {new Date(user!.created_at).toLocaleDateString()}</p>
            <Button type="submit" busy={busy === 'profile'}>Save profile</Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Preferences</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act('prefs', () => savePrefs(draft), 'Preferences saved') }}>
            <Select label="Preferred language" options={LANGUAGES} value={draft.preferred_language} onChange={(e) => setDraft({ ...draft, preferred_language: e.target.value })} />
            <Select label="Default platform" options={PLATFORMS} value={draft.preferred_platform} onChange={(e) => setDraft({ ...draft, preferred_platform: e.target.value })} />
            <Select label="Default tone" options={TONES} value={draft.preferred_tone} onChange={(e) => setDraft({ ...draft, preferred_tone: e.target.value })} />
            <Select label="Theme" options={['dark', 'light', 'system']} value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value as typeof draft.theme })} />
            <Button type="submit" busy={busy === 'prefs'}>Save preferences</Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Change password</h2>
          <form className="space-y-3" onSubmit={(e) => {
            const form = e.currentTarget, body = data(e)
            act('password', () => api('/auth/password', { method: 'PUT', body }), 'Password changed').then((ok) => ok && form.reset())
          }}>
            <Input label="Current password" name="current_password" type="password" required autoComplete="current-password" />
            <Input label="New password" name="new_password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
            <Button type="submit" busy={busy === 'password'}>Update password</Button>
          </form>
        </Card>
        <Card className="space-y-4">
          <h2 className="font-semibold">Account</h2>
          <p className="text-sm text-muted">AI: {status?.ai_configured ? `configured (${status.model})` : 'not configured'} · Web search {status?.web_search ? 'on' : 'off'} · Code interpreter {status?.code_interpreter ? 'on' : 'off'}</p>
          <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={signOut}>Log out</Button><Button variant="danger" onClick={() => setDeleting(true)}>Delete account</Button></div>
        </Card>
      </div>
      {deleting && (
        <Modal title="Delete your account?" onClose={() => setDeleting(false)}>
          <form className="space-y-3" onSubmit={(e) => {
            const body = data(e)
            act('delete', async () => { await api('/auth/account', { method: 'DELETE', body }); setUser(null) }, 'Account deleted')
          }}>
            <p className="text-sm text-muted">This permanently removes your content, chats and files.</p>
            <Input label="Enter your password to confirm" name="password" type="password" required />
            <Button type="submit" variant="danger" busy={busy === 'delete'}>Delete my account</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
