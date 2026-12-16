import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, CopyButton, EmptyState, ErrorState, Modal, PageTitle, Skeleton } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { TOOLS } from '../layouts/AppLayout'
import { api } from '../services/api'
import { cap, joinSections, toSections } from '../services/content'
import type { Content } from '../types'

type Stats = { total_generated: number; saved_count: number; popular_categories: { name: string; count: number }[]; by_type: { name: string; count: number }[] }

export default function Dashboard() {
  const { user, toast } = useApp()
  const [data, setData] = useState<{ stats: Stats; recent: Content[] } | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Content | null>(null)
  const load = useCallback(() => {
    setError('')
    Promise.all([api<Stats>('/dashboard/stats'), api<Content[]>('/dashboard/recent')])
      .then(([stats, recent]) => setData({ stats, recent })).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const text = open ? joinSections(toSections(open.content_type, open.generated_output, open.platform)) : ''
  async function saveOpen() {
    try {
      await api('/content/save', { body: { content_type: open!.content_type, platform: open!.platform, category: open!.category, topic: open!.topic, input_parameters: open!.input_parameters, generated_output: { text } } })
      toast('Saved to library'); setOpen(null); load()
    } catch (e) { toast((e as Error).message, true) }
  }
  const max = Math.max(1, ...(data?.stats.popular_categories.map((c) => c.count) ?? []))

  return (
    <>
      <PageTitle title={`Welcome, ${user!.username}`} sub="What are you creating today?" />
      <div className="mb-6 flex flex-wrap gap-2">
        {TOOLS.slice(0, 4).map(({ to, label, icon: Icon }) => <Link key={to} to={to} className="inline-flex items-center gap-2 rounded-lg border border-line bg-raised px-4 py-2 text-sm hover:border-primary"><Icon size={15} />New {label.toLowerCase()}</Link>)}
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : !data ? <Skeleton /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card><p className="text-sm text-muted">Total content generated</p><p className="mt-1 text-3xl font-semibold">{data.stats.total_generated}</p></Card>
            <Link to="/app/library"><Card className="h-full hover:border-primary"><p className="text-sm text-muted">Saved content</p><p className="mt-1 text-3xl font-semibold">{data.stats.saved_count}</p></Card></Link>
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
            <Card>
              <h2 className="mb-3 font-semibold">Recent generations</h2>
              {data.recent.length === 0 ? <EmptyState title="Nothing generated yet" text="Your generation history will show up here." /> : (
                <ul className="divide-y divide-line">{data.recent.map((r) => (
                  <li key={r.id}><button onClick={() => setOpen(r)} className="flex w-full items-center gap-3 py-3 text-left hover:text-link">
                    <span className="min-w-0 flex-1 truncate text-sm">{r.topic}</span>
                    <span className="text-xs text-muted">{cap(r.content_type)} · {new Date(r.created_at).toLocaleDateString()}</span>
                  </button></li>
                ))}</ul>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 font-semibold">Popular categories</h2>
              {data.stats.popular_categories.length === 0 ? <p className="text-sm text-muted">Appears after your first generations.</p> : data.stats.popular_categories.map((c) => (
                <div key={c.name} className="mb-3 last:mb-0">
                  <div className="mb-1 flex justify-between text-sm"><span>{c.name}</span><span className="text-muted">{c.count}</span></div>
                  <div className="h-1.5 rounded-full bg-raised"><div className="h-full rounded-full bg-primary" style={{ width: `${(c.count / max) * 100}%` }} /></div>
                </div>
              ))}
            </Card>
          </div>
          <div>
            <h2 className="mb-3 font-semibold">AI tools</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{TOOLS.map(({ to, label, desc, icon: Icon }) => <Link key={to} to={to}><Card className="h-full hover:border-primary"><Icon size={18} className="mb-2 text-link" /><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted">{desc}</p></Card></Link>)}</div>
          </div>
        </div>
      )}
      {open && (
        <Modal title={open.topic.slice(0, 80)} onClose={() => setOpen(null)}>
          <p className="max-h-[50vh] overflow-y-auto text-sm whitespace-pre-wrap">{text}</p>
          <div className="mt-4 flex gap-2"><CopyButton text={text} /><Button small onClick={saveOpen}>Save to library</Button></div>
        </Modal>
      )}
    </>
  )
}
