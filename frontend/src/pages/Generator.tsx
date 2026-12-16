import { RefreshCw, Save, Search, ShieldCheck, Sparkles, PenLine } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Button, Card, CopyButton, EmptyState, ErrorState, Input, PageTitle, Select, Skeleton, Sources, Tabs, Textarea, Toggle } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { api } from '../services/api'
import { CATEGORIES, joinSections, LANGUAGES, PLATFORMS, TONES, toSections, type Section } from '../services/content'
import type { Kind, Source, Step } from '../types'

type Field = { name: string; label: string; type: 'text' | 'area' | 'select' | 'number' | 'check'; options?: any[]; def?: unknown; min?: number; max?: number; placeholder?: string }
const topic: Field = { name: 'topic', label: 'Topic or video description', type: 'area', placeholder: 'e.g. Bhangra performance at a college fest' }
const platform: Field = { name: 'platform', label: 'Platform', type: 'select', options: PLATFORMS }
const category: Field = { name: 'category', label: 'Category', type: 'select', options: CATEGORIES }
const tone: Field = { name: 'tone', label: 'Tone', type: 'select', options: TONES }
const language: Field = { name: 'language', label: 'Language', type: 'select', options: LANGUAGES }
const length: Field = { name: 'length', label: 'Length', type: 'select', options: ['short', 'medium', 'long'], def: 'medium' }
const num = (name: string, label: string, def: number, min: number, max: number): Field => ({ name, label, type: 'number', def, min, max })

const CONFIG: Record<Kind, { title: string; sub: string; fields: Field[] }> = {
  caption: { title: 'Caption generator', sub: 'Several distinct captions, each editable.', fields: [topic, platform, category, language, tone, length, num('variations', 'Variations', 3, 1, 6)] },
  hashtags: { title: 'Hashtag generator', sub: 'AI suggestions in four groups. They are not verified trending hashtags.', fields: [topic, platform, category, num('count', 'Number of hashtags', 20, 4, 30), language] },
  description: { title: 'Description generator', sub: 'Intro, body, keywords and call to action.', fields: [topic, platform, category, language, tone, length, { name: 'include_emojis', label: 'Include emojis', type: 'check', def: true }, { name: 'include_hashtags', label: 'Include hashtags', type: 'check', def: true }] },
  title: { title: 'Title generator', sub: 'Multiple angles for reels, Shorts and videos.', fields: [topic, { name: 'format', label: 'Format', type: 'select', options: [{ value: 'instagram_reels', label: 'Instagram Reels' }, { value: 'facebook_reels', label: 'Facebook Reels' }, { value: 'youtube_shorts', label: 'YouTube Shorts' }, { value: 'youtube_video', label: 'YouTube video' }] }, language, tone, num('variations', 'Variations', 6, 2, 10)] },
  script: { title: 'Video script generator', sub: 'A timed script from hook to call to action.', fields: [{ ...topic, label: 'Video topic' }, category, platform, { name: 'duration', label: 'Duration (seconds)', type: 'select', options: [15, 30, 45, 60], def: 30 }, language, tone, { name: 'audience', label: 'Target audience', type: 'text', placeholder: 'e.g. college students' }] },
  ideas: { title: 'Content idea generator', sub: 'Original, filmable ideas for your niche.', fields: [{ name: 'niche', label: 'Niche', type: 'text', placeholder: 'e.g. budget travel' }, platform, { name: 'audience', label: 'Audience', type: 'text', placeholder: 'e.g. first-time solo travellers' }, { name: 'content_format', label: 'Content format', type: 'select', options: ['Short video', 'Long video', 'Carousel', 'Story', 'Live stream'] }, language, num('count', 'Number of ideas', 5, 1, 10)] },
  repurpose: { title: 'Multi-platform repurposing', sub: 'One idea, adapted for Instagram, Facebook and YouTube.', fields: [{ ...topic, label: 'Your content idea' }, language, tone] },
}

export default function Generator() {
  const { tool } = useParams()
  return tool && tool in CONFIG ? <Tool key={tool} kind={tool as Kind} /> : <Navigate to="/app" replace />
}

function Tool({ kind }: { kind: Kind }) {
  const { prefs, status, toast } = useApp()
  const cfg = CONFIG[kind]
  const [form, setForm] = useState<Record<string, any>>(() => {
    const preferred: Record<string, string> = { language: prefs.preferred_language, platform: prefs.preferred_platform, tone: prefs.preferred_tone }
    return Object.fromEntries(cfg.fields.map((f) => [f.name, preferred[f.name] ?? f.def ?? (f.type === 'select' ? (typeof f.options![0] === 'object' ? f.options![0].value : f.options![0]) : '')]))
  })
  const [research, setResearch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sections, setSections] = useState<Section[]>([])
  const [meta, setMeta] = useState<{ sources: Source[]; steps: Step[]; warnings: string[]; sent: any } | null>(null)
  const [group, setGroup] = useState('')
  const [working, setWorking] = useState('')
  const groups = [...new Set(sections.map((s) => s.group).filter(Boolean))] as string[]
  const shown = groups.length ? sections.filter((s) => s.group === group) : sections

  useEffect(() => { if (groups.length && !groups.includes(group)) setGroup(groups[0]) }, [sections])

  function payload() {
    const body: Record<string, any> = { ...form, research }
    for (const f of cfg.fields) if (f.type === 'number' || f.name === 'duration') body[f.name] = Number(body[f.name])
    return body
  }

  async function run(body = payload()) {
    setBusy(true); setError('')
    try {
      const res = await api<any>(`/generate/${kind}`, { body })
      setSections(toSections(kind, res, res.platform))
      setMeta({ sources: res.sources, steps: res.agent_steps, warnings: res.warnings, sent: body })
      toast('Generated')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function regenerateOne(section: Section) {
    setWorking(section.key)
    try {
      const avoid = sections.filter((s) => s.key.startsWith('v')).map((s) => s.text.slice(0, 3000))
      const res = await api<any>('/generate/caption', { body: { ...meta!.sent, variations: 1, avoid: avoid.slice(0, 12) } })
      const fresh = res.variations[0]
      setSections((all) => all.map((s) => (s.key === section.key ? { ...s, text: fresh.text, heading: `${s.heading.split(' · ')[0]} · ${fresh.style}` } : s)))
      toast('Caption regenerated')
    } catch (e) {
      toast((e as Error).message, true)
    } finally {
      setWorking('')
    }
  }

  async function save(key: string, text: string, platformName: string) {
    setWorking('save-' + key)
    try {
      await api('/content/save', { body: { content_type: kind, platform: platformName, category: meta!.sent.category ?? '', topic: (meta!.sent.topic ?? meta!.sent.niche).slice(0, 500), input_parameters: meta!.sent, generated_output: { text } } })
      toast('Saved to library')
    } catch (e) {
      toast((e as Error).message, true)
    } finally {
      setWorking('')
    }
  }

  const set = (name: string, value: unknown) => setForm((f) => ({ ...f, [name]: value }))
  const all = joinSections(sections)
  const allPlatform = groups.length ? 'multi' : (sections[0]?.platform ?? 'multi')
  const allTags = kind === 'hashtags' ? sections.map((s) => s.text).join(' ') : all

  return (
    <>
      <PageTitle title={cfg.title} sub={cfg.sub} />
      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
        <Card>
          <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); run() }}>
            {cfg.fields.map((f) => {
              const common = { key: f.name, label: f.label, value: form[f.name], onChange: (e: any) => set(f.name, e.target.value) }
              if (f.type === 'area') return <Textarea {...common} key={f.name} required minLength={3} maxLength={1500} rows={4} placeholder={f.placeholder} />
              if (f.type === 'select') return <Select {...common} key={f.name} options={f.options!} />
              if (f.type === 'check') return <Toggle key={f.name} label={f.label} checked={form[f.name]} onChange={(v) => set(f.name, v)} />
              return <Input {...common} key={f.name} required type={f.type} min={f.min} max={f.max} minLength={f.type === 'text' ? 2 : undefined} maxLength={200} placeholder={f.placeholder} />
            })}
            <div className="rounded-lg border border-line p-3">
              <Toggle label="Research the web first" checked={research} onChange={setResearch} disabled={status?.web_search === false} />
              <p className="mt-1 text-xs text-muted">Uses the web search tool and shows sources. May cost extra and take longer.</p>
            </div>
            <Button type="submit" busy={busy} className="w-full"><Sparkles size={15} />{busy ? 'Working…' : 'Generate'}</Button>
          </form>
        </Card>

        <div className="min-w-0 space-y-4">
          {error && <ErrorState message={error} onRetry={() => run()} />}
          {busy ? <Skeleton /> : !meta ? (
            !error && <EmptyState title="Your results will appear here" text="Fill in the form and select Generate." />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={allTags} label="Copy all" />
                <Button variant="secondary" small busy={working === 'save-all'} onClick={() => save('all', allTags, allPlatform)}><Save size={14} />Save all to library</Button>
                <Button variant="secondary" small onClick={() => run(payload())}><RefreshCw size={14} />Regenerate all</Button>
              </div>
              {meta.warnings.map((w) => <p key={w} className="rounded-xl border border-warn/50 px-4 py-3 text-sm text-warn">{w}</p>)}
              {groups.length > 0 && <Tabs tabs={groups} value={group} onChange={setGroup} />}
              {shown.map((s) => (
                <Card key={s.key} className="space-y-3">
                  <h3 className="text-sm font-medium text-muted">{s.heading}</h3>
                  <textarea aria-label={s.heading} value={s.text} rows={Math.min(12, Math.max(2, s.text.split('\n').reduce((n, l) => n + Math.ceil((l.length || 1) / 65), 0)))}
                    onChange={(e) => setSections((list) => list.map((x) => (x.key === s.key ? { ...x, text: e.target.value } : x)))}
                    className="w-full resize-y rounded-lg border border-transparent bg-raised/40 text-sm leading-relaxed hover:border-line focus:border-primary p-2" />
                  <div className="flex flex-wrap gap-2">
                    <CopyButton text={s.text} />
                    <Button variant="secondary" small busy={working === 'save-' + s.key} disabled={!s.text.trim()} onClick={() => save(s.key, s.text, s.platform)}><Save size={14} />Save</Button>
                    {kind === 'caption' && s.key.startsWith('v') && <Button variant="ghost" small busy={working === s.key} disabled={!!working} onClick={() => regenerateOne(s)}><RefreshCw size={14} />Regenerate</Button>}
                  </div>
                </Card>
              ))}
              <details className="rounded-xl border border-line p-4 text-sm">
                <summary className="cursor-pointer text-muted">What the agent did</summary>
                <ul className="mt-2 space-y-1">{meta.steps.map((s, i) => <li key={i} className="flex gap-2">{s.tool === 'web_search' ? <Search size={14} /> : s.tool === 'write' ? <PenLine size={14} /> : <ShieldCheck size={14} />}{s.label}</li>)}</ul>
              </details>
              <Sources items={meta.sources} />
            </>
          )}
        </div>
      </div>
    </>
  )
}
