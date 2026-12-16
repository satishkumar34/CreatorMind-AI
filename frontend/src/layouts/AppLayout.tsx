import { Bot, Captions, FileText, Hash, LayoutDashboard, Library, Lightbulb, LogOut, Menu, Repeat2, Settings, Type, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Button, Logo } from '../components/ui'
import { useApp } from '../hooks/useApp'

export const TOOLS = [
  { to: '/app/generate/caption', label: 'Captions', icon: Captions, desc: 'Fresh captions in your tone' },
  { to: '/app/generate/hashtags', label: 'Hashtags', icon: Hash, desc: 'Grouped hashtag suggestions' },
  { to: '/app/generate/description', label: 'Descriptions', icon: FileText, desc: 'Platform-ready descriptions' },
  { to: '/app/generate/title', label: 'Titles', icon: Type, desc: 'Titles for reels and videos' },
  { to: '/app/generate/script', label: 'Video scripts', icon: Video, desc: 'Timed hook-to-CTA scripts' },
  { to: '/app/generate/ideas', label: 'Content ideas', icon: Lightbulb, desc: 'Original ideas for your niche' },
  { to: '/app/generate/repurpose', label: 'Repurpose', icon: Repeat2, desc: 'One idea, three platforms' },
  { to: '/app/assistant', label: 'AI assistant', icon: Bot, desc: 'Agent with web search and code' },
]
const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard }, ...TOOLS,
  { to: '/app/library', label: 'Content library', icon: Library }, { to: '/app/settings', label: 'Settings', icon: Settings },
]

export default function AppLayout() {
  const { user, status, signOut } = useApp()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="lg:pl-64">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Link to="/app"><Logo /></Link>
        <Button variant="ghost" small onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></Button>
      </header>
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 flex-col border-r border-line bg-surface p-4 lg:flex ${open ? 'flex' : 'hidden'}`}>
        <div className="mb-6 flex items-center justify-between">
          <Link to="/app"><Logo /></Link>
          <Button variant="ghost" small className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></Button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/app'} className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-primary/15 font-medium text-link' : 'text-muted hover:bg-raised hover:text-fg'}`}>
              <Icon size={17} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
          <Link to="/app/settings" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised text-sm font-semibold uppercase">{user!.username[0]}</Link>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user!.username}</p><p className="truncate text-xs text-muted">{user!.email}</p></div>
          <Button variant="ghost" small onClick={signOut} aria-label="Log out" title="Log out"><LogOut size={16} /></Button>
        </div>
      </aside>
      <main className="mx-auto max-w-6xl p-4 sm:p-8">
        {status && !status.ai_configured && (
          <p className="mb-6 rounded-xl border border-warn/50 bg-surface px-4 py-3 text-sm text-warn">
            AI is not connected yet. Add AZURE_AI_ENDPOINT, AZURE_AI_KEY and AZURE_AI_MODEL to the server's .env file and restart.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
