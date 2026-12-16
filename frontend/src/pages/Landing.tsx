import { Check, Minus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClass, Card, Logo } from '../components/ui'
import { useApp } from '../hooks/useApp'
import { TOOLS } from '../layouts/AppLayout'

const STEPS = [
  ['Describe your content', 'Tell us the topic, platform, language and tone.'],
  ['Let the agent work', 'It can research the web, write, and check its own draft before you see it.'],
  ['Edit, save, publish', 'Fine-tune, copy what you like and keep the best in your library.'],
]
const PLATFORMS = [
  ['Instagram', 'Reels captions, hashtags and titles'],
  ['Facebook', 'Community-style posts and Reels'],
  ['YouTube', 'Shorts and long-form titles, descriptions and scripts'],
]
const COMPARE: [string, boolean, boolean][] = [
  ['Writes drafts from a prompt', true, true], ['Separate versions for each platform', true, false],
  ['Forms built for creator tasks', true, false], ['Checks timing, counts and duplicates', true, false],
  ['Searchable library of your content', true, false],
]
const FAQ = [
  ['Will this make my content go viral?', 'No tool can promise that. CreatorMind AI helps you write faster and more clearly; reach depends on your content, audience and the platform.'],
  ['Are the hashtags trending?', 'They are AI suggestions, not verified trend data, even when web research is on. Check them on the platform before relying on them.'],
  ['Which AI model is used?', 'A model deployed in Microsoft Foundry by whoever runs this app, called through the Responses API.'],
  ['Can other users see my content?', 'No. Your history, library and chats are tied to your account. Text you submit is sent to Microsoft to generate results, and web search sends queries to Microsoft’s search service.'],
  ['Which languages can I use?', 'English, Hindi, Hinglish, Punjabi, Tamil and many more. Quality varies with the model, so review before posting.'],
]
const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="mx-auto max-w-5xl scroll-mt-20 px-4 py-14">
    <h2 className="mb-8 text-center text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
    {children}
  </section>
)

export default function Landing() {
  const { user } = useApp()
  const start = user ? '/app' : '/register'
  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <Logo />
          <div className="ml-auto hidden gap-6 text-sm text-muted md:flex">
            <a href="#features" className="hover:text-fg">Features</a><a href="#how" className="hover:text-fg">How it works</a>
            <a href="#compare" className="hover:text-fg">Compare</a><a href="#faq" className="hover:text-fg">FAQ</a>
          </div>
          <div className="ml-auto flex gap-2 md:ml-0">
            {!user && <Link to="/login" className={buttonClass('ghost')}>Login</Link>}
            <Link to={start} className={`${buttonClass()} ${user ? '' : 'max-sm:hidden'}`}>{user ? 'Open app' : 'Get Started'}</Link>
          </div>
        </nav>
      </header>
      <div className="bg-[radial-gradient(60%_60%_at_50%_0%,color-mix(in_oklab,var(--primary)_22%,transparent),transparent)]">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:py-28">
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Create Smarter. <span className="block bg-linear-to-r from-primary to-electric bg-clip-text text-transparent">Grow Faster.</span></h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">An AI content platform for creators: captions, hashtags, titles, scripts and ideas, adapted to Instagram, Facebook and YouTube.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to={start} className={buttonClass()}>Get Started</Link>
            <Link to="/login" className={buttonClass('secondary')}>Login</Link>
          </div>
        </div>
      </div>
      <Section id="features" title="Everything from idea to post">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map(({ label, desc, icon: Icon }) => <Card key={label}><Icon className="mb-3 text-link" size={20} /><h3 className="font-medium">{label}</h3><p className="mt-1 text-sm text-muted">{desc}</p></Card>)}
        </div>
      </Section>
      <Section id="how" title="How it works">
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([t, d], i) => <li key={t}><Card className="h-full"><span className="mb-3 grid size-8 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-link">{i + 1}</span><h3 className="font-medium">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></Card></li>)}
        </ol>
      </Section>
      <Section id="platforms" title="Supported platforms">
        <div className="grid gap-4 md:grid-cols-3">{PLATFORMS.map(([p, d]) => <Card key={p} className="text-center"><h3 className="text-lg font-semibold">{p}</h3><p className="mt-1 text-sm text-muted">{d}</p></Card>)}</div>
      </Section>
      <Section id="compare" title="CreatorMind AI or a blank chat box">
        <Card className="overflow-x-auto p-0!">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left"><th className="p-4 font-medium">Feature</th><th className="p-4 text-center font-medium">CreatorMind AI</th><th className="p-4 text-center font-medium text-muted">Plain chat prompt</th></tr></thead>
            <tbody>{COMPARE.map(([f, a, b]) => <tr key={f} className="border-b border-line last:border-0"><td className="p-4">{f}</td>{[a, b].map((v, i) => <td key={i} className="p-4 text-center">{v ? <Check size={18} className="mx-auto text-ok" aria-label="Included" /> : <Minus size={18} className="mx-auto text-muted" aria-label="Not built in" />}</td>)}</tr>)}</tbody>
          </table>
        </Card>
      </Section>
      <Section id="faq" title="Questions">
        <div className="mx-auto max-w-2xl space-y-3">{FAQ.map(([q, a]) => <details key={q} className="rounded-xl border border-line bg-surface p-4"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</div>
      </Section>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-muted">
          <Logo /><span>Create Smarter. Grow Faster.</span><span>© {new Date().getFullYear()} CreatorMind AI</span>
        </div>
      </footer>
    </div>
  )
}
