import { Pencil, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Button, Card, CopyButton, EmptyState, ErrorState, Input, Modal, PageTitle, Select, Skeleton, Textarea } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { api } from '../services/api'
import { cap, joinSections, PLATFORMS, toSections, TYPES } from '../services/content'
import type { Content } from '../types'

const SIZE = 20
const textOf = (c: Content) => (typeof c.generated_output.text === 'string' ? c.generated_output.text : joinSections(toSections(c.content_type, c.generated_output, c.platform)))
const platforms = [...PLATFORMS, { value: 'multi', label: 'Multi-platform' }]

export default function Library() {
  const { toast } = useApp()
  const [filter, setFilter] = useState({ q: '', content_type: '', platform: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ items: Content[]; total: number } | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<{ id: number; topic: string; platform: string; text: string } | null>(null)
  const [removing, setRemoving] = useState<Content | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (signal?: { stale: boolean }) => {
    const query = new URLSearchParams({ page: String(page), page_size: String(SIZE) })
    Object.entries(filter).forEach(([k, v]) => v && query.set(k, v))
    try {
      const result = await api(`/content?${query}`)
      if (!signal?.stale) { setData(result); setError('') }
    } catch (e) { if (!signal?.stale) setError((e as Error).message) }
  }, [filter, page])

  useEffect(() => {
    const signal = { stale: false }
    const timer = setTimeout(() => load(signal), 250)
    return () => { signal.stale = true; clearTimeout(timer) }
  }, [load])

  const change = (patch: Partial<typeof filter>) => { setFilter((f) => ({ ...f, ...patch })); setPage(1) }

  async function act(fn: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await fn(); toast(done); setEditing(null); setRemoving(null); await load() }
    catch (e) { toast((e as Error).message, true) }
    finally { setBusy(false) }
  }
  const update = (e: FormEvent) => {
    e.preventDefault()
    act(() => api(`/content/${editing!.id}`, { method: 'PUT', body: { topic: editing!.topic, platform: editing!.platform, generated_output: { text: editing!.text } } }), 'Changes saved')
  }
  const remove = () => act(async () => {
    await api(`/content/${removing!.id}`, { method: 'DELETE' })
    if (data!.items.length === 1 && page > 1) setPage(page - 1)
  }, 'Deleted')

  const filtering = filter.q || filter.content_type || filter.platform
  return (
    <>
      <PageTitle title="Content library" sub="Everything you have saved." />
      <Card className="mb-4 grid gap-3 sm:grid-cols-3">
        <Input label="Search" type="search" maxLength={100} placeholder="Search topic or text" value={filter.q} onChange={(e) => change({ q: e.target.value })} />
        <Select label="Content type" value={filter.content_type} onChange={(e) => change({ content_type: e.target.value })} options={[{ value: '', label: 'All types' }, ...TYPES.map((t) => ({ value: t, label: cap(t) }))]} />
        <Select label="Platform" value={filter.platform} onChange={(e) => change({ platform: e.target.value })} options={[{ value: '', label: 'All platforms' }, ...platforms]} />
      </Card>
      {error ? <ErrorState message={error} onRetry={() => load()} /> : !data ? <Skeleton /> : data.items.length === 0 ? (
        <EmptyState title={filtering ? 'No matches' : 'Your library is empty'} text={filtering ? 'Try a different search or filter.' : 'Save results from any generator and they will appear here.'}>
          {filtering && <Button variant="secondary" small onClick={() => change({ q: '', content_type: '', platform: '' })}>Clear filters</Button>}
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {data.items.map((c) => (
            <Card key={c.id} className="space-y-3">
              <div className="flex flex-wrap justify-between gap-2"><h2 className="font-medium break-words">{c.topic}</h2><span className="text-xs text-muted">{cap(c.content_type)} · {c.platform === 'multi' ? 'Multi-platform' : cap(c.platform)} · {new Date(c.updated_at).toLocaleDateString()}</span></div>
              <p className="line-clamp-4 text-sm break-words whitespace-pre-wrap text-muted">{textOf(c)}</p>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={textOf(c)} />
                <Button variant="secondary" small onClick={() => setEditing({ id: c.id, topic: c.topic, platform: c.platform, text: textOf(c) })}><Pencil size={14} />View and edit</Button>
                <Button variant="ghost" small onClick={() => setRemoving(c)}><Trash2 size={14} />Delete</Button>
              </div>
            </Card>
          ))}
          {data.total > SIZE && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <Button variant="secondary" small disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-muted">Page {page} of {Math.ceil(data.total / SIZE)}</span>
              <Button variant="secondary" small disabled={page * SIZE >= data.total} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </div>
      )}
      {editing && (
        <Modal title="Edit content" onClose={() => setEditing(null)}>
          <form onSubmit={update} className="space-y-3">
            <Input label="Topic" required maxLength={500} value={editing.topic} onChange={(e) => setEditing({ ...editing, topic: e.target.value })} />
            <Select label="Platform" options={platforms} value={editing.platform} onChange={(e) => setEditing({ ...editing, platform: e.target.value })} />
            <Textarea label="Content" required rows={10} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
            <Button type="submit" busy={busy}>Save changes</Button>
          </form>
        </Modal>
      )}
      {removing && (
        <Modal title="Delete this content?" onClose={() => setRemoving(null)}>
          <p className="mb-4 text-sm text-muted">“{removing.topic.slice(0, 100)}” will be permanently deleted.</p>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" busy={busy} onClick={remove}>Delete</Button></div>
        </Modal>
      )}
    </>
  )
}
