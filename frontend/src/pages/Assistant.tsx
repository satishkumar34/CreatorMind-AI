import { Download, Paperclip, Plus, Save, Send, Trash2, X, Wrench } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button, Card, CopyButton, ErrorState, Modal, PageTitle, Sources, Toggle } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { api } from '../services/api'
import type { Message } from '../types'

type Session = { id: number; title: string }
const STARTERS = ['Give me 5 alternative hooks for a street food reel', 'Make this caption shorter and funnier: ', 'Give me content ideas for Reels creators.', 'Calculate engagement rate: 12,400 views, 980 likes, 64 comments, 41 shares']

export default function Assistant() {
  const { status, toast } = useApp()
  const [sessions, setSessions] = useState<Session[]>([])
  const [active, setActive] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [files, setFiles] = useState<{ id: number; filename: string }[]>([])
  const [web, setWeb] = useState(status?.web_search !== false)
  const [code, setCode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const current = useRef<number | null>(null)

  const loadSessions = useCallback(() => api<Session[]>('/chat/sessions').then(setSessions).catch((e) => setError(e.message)), [])
  useEffect(() => { loadSessions() }, [loadSessions])
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: 'nearest' }) }, [messages, busy])

  async function open(id: number | null) {
    current.current = id
    setActive(id); setMessages([]); setFiles([]); setError('')
    if (!id) return
    try {
      const data = await api(`/chat/sessions/${id}`)
      if (current.current === id) setMessages(data.messages)
    } catch (e) { setError((e as Error).message) }
  }

  async function send(e?: FormEvent) {
    e?.preventDefault()
    const message = input.trim()
    if (!message || busy) return
    const target = active
    setBusy(true); setError(''); setInput('')
    setMessages((m) => [...m, { id: -1, role: 'user', message, attachments: files.map((f) => f.filename) }])
    try {
      const res = await api('/chat', { body: { message, session_id: target, attachment_ids: files.map((f) => f.id), web_search: web, code_interpreter: code } })
      current.current = res.session_id
      setActive(res.session_id); setMessages((m) => [...m, res.reply]); setFiles([])
      loadSessions()
    } catch (err) {
      setError((err as Error).message); setInput(message); setMessages((m) => m.filter((x) => x.id !== -1))
    } finally { setBusy(false) }
  }

  async function upload(file?: File) {
    if (!file) return
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await api('/chat/upload', { body })
      setFiles((f) => [...f, res]); setCode(true); toast(`${res.filename} attached`)
    } catch (e) { toast((e as Error).message, true) }
    finally { setUploading(false); if (picker.current) picker.current.value = '' }
  }

  async function saveReply(m: Message) {
    try {
      await api('/content/save', { body: { content_type: 'note', platform: 'multi', topic: m.message.replace(/[#*_]/g, '').slice(0, 80) || 'Assistant reply', generated_output: { text: m.message } } })
      toast('Saved to library')
    } catch (e) { toast((e as Error).message, true) }
  }

  async function remove() {
    try { await api(`/chat/sessions/${active}`, { method: 'DELETE' }); setRemoving(false); open(null); loadSessions(); toast('Conversation deleted') }
    catch (e) { toast((e as Error).message, true) }
  }

  return (
    <>
      <PageTitle title="AI content assistant" sub="A local AI assistant powered by Ollama. It can work with your saved content library." />
      <div className="grid items-start gap-4 md:grid-cols-[15rem_1fr]">
        <Card className="p-3!">
          <Button variant="secondary" small className="mb-2 w-full" disabled={busy} onClick={() => open(null)}><Plus size={14} />New chat</Button>
          <ul className="max-h-32 space-y-1 overflow-y-auto md:max-h-[60vh]">
            {sessions.map((s) => <li key={s.id}><button disabled={busy} onClick={() => open(s.id)} className={`w-full truncate rounded-lg px-2 py-1.5 text-left text-sm ${active === s.id ? 'bg-primary/15 text-link' : 'text-muted hover:bg-raised'}`}>{s.title}</button></li>)}
            {!sessions.length && <li className="px-2 text-xs text-muted">No conversations yet.</li>}
          </ul>
        </Card>
        <Card className="flex min-w-0 flex-col gap-4">
          {active && <div className="flex justify-end"><Button variant="ghost" small disabled={busy} onClick={() => setRemoving(true)}><Trash2 size={14} />Delete chat</Button></div>}
          <div className="max-h-[55vh] min-h-48 space-y-4 overflow-y-auto">
            {!messages.length && (
              <div className="grid gap-2 sm:grid-cols-2">{STARTERS.map((s) => <button key={s} onClick={() => setInput(s)} className="rounded-xl border border-line p-3 text-left text-sm text-muted hover:border-primary hover:text-fg">{s}</button>)}</div>
            )}
            {messages.map((m, i) => m.role === 'user' ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-4 py-2.5 text-sm break-words whitespace-pre-wrap text-white">
                {m.message}{m.attachments?.map((a) => <span key={a} className="mt-1 block text-xs opacity-80">📎 {a}</span>)}
              </div>
            ) : (
              <div key={i} className="space-y-3 rounded-2xl bg-raised p-4 text-sm">
                {!!m.steps?.length && (
                  <ul className="space-y-1 text-xs text-muted">{m.steps.map((s, j) => <li key={j}>
                    {s.code ? <details><summary className="cursor-pointer"><Wrench size={12} className="mr-1 inline" />{s.label}</summary><pre className="mt-1 overflow-x-auto rounded bg-bg p-2">{s.code}</pre></details> : <span><Wrench size={12} className="mr-1 inline" />{s.label}</span>}
                  </li>)}</ul>
                )}
                <div className="md break-words"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                  a: ({ href, children }) => href?.startsWith('http') ? <a href={href} target="_blank" rel="noreferrer noopener">{children}</a> : <span>{children}</span>,
                  img: ({ alt }) => <span>{alt}</span>,
                }}>{m.message}</ReactMarkdown></div>
                {m.files?.map((f) => <a key={f.id} href={`/api/chat/files/${f.id}`} download={f.filename} className="mr-3 inline-flex items-center gap-1 text-link underline"><Download size={14} />{f.filename}</a>)}
                <Sources items={m.sources} />
                <div className="flex gap-2"><CopyButton text={m.message} /><Button variant="secondary" small onClick={() => saveReply(m)}><Save size={14} />Save</Button></div>
              </div>
            ))}
            {busy && <p role="status" className="animate-pulse text-sm text-muted">Thinking with your local AI model…</p>}
            <div ref={end} />
          </div>
          {error && <ErrorState message={error} />}
          <form onSubmit={send} className="space-y-2">
            {!!files.length && <div className="flex flex-wrap gap-2">{files.map((f) => <span key={f.id} className="inline-flex items-center gap-1 rounded-full bg-raised px-3 py-1 text-xs">{f.filename}<button type="button" aria-label={`Remove ${f.filename}`} onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))}><X size={12} /></button></span>)}</div>}
            <textarea aria-label="Message" value={input} onChange={(e) => setInput(e.target.value)} rows={3} maxLength={8000} placeholder="Ask, or paste text to rewrite, shorten or expand…"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm focus:border-primary" />
            <div className="flex flex-wrap items-center gap-4">
              <Toggle label="Web search" checked={web} onChange={setWeb} disabled={status?.web_search === false} />
              <Toggle label="Code interpreter" checked={code} onChange={setCode} disabled={status?.code_interpreter === false} />
              <input ref={picker} type="file" hidden accept=".csv,.tsv,.xlsx,.json,.txt" onChange={(e) => upload(e.target.files?.[0])} />
              <Button variant="ghost" small busy={uploading} disabled={status?.code_interpreter === false || files.length >= 5} onClick={() => picker.current?.click()}><Paperclip size={14} />Attach data</Button>
              <Button type="submit" busy={busy} disabled={!input.trim() || uploading} className="ml-auto"><Send size={14} />Send</Button>
            </div>
          </form>
        </Card>
      </div>
      {removing && (
        <Modal title="Delete this conversation?" onClose={() => setRemoving(false)}>
          <p className="mb-4 text-sm text-muted">Its messages and files will be permanently deleted.</p>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRemoving(false)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete</Button></div>
        </Modal>
      )}
    </>
  )
}
