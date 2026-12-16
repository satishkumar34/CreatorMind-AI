import { AlertTriangle, Check, Copy, Inbox, Loader2, Sparkles, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { useApp } from '../hooks/useApp'

const VARIANTS = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-line bg-raised text-fg hover:border-primary',
  ghost: 'text-muted hover:bg-raised hover:text-fg',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}
export const buttonClass = (variant: keyof typeof VARIANTS = 'primary', small = false) =>
  `inline-flex items-center justify-center gap-2 rounded-lg font-medium disabled:opacity-50 ${small ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'} ${VARIANTS[variant]}`

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; small?: boolean; busy?: boolean }
export const Button = ({ variant, small, busy, children, className = '', disabled, type = 'button', ...p }: BtnProps) => (
  <button type={type} className={`${buttonClass(variant, small)} ${className}`} disabled={disabled || busy} {...p}>
    {busy && <Loader2 size={14} className="animate-spin" />}{children}
  </button>
)

const CONTROL = 'w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-fg placeholder:text-muted/70 focus:border-primary'
const Wrap = ({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
    {children}
    {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
  </div>
)
export function Input({ label, hint, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId()
  return <Wrap label={label} hint={hint} id={id}><input id={id} className={CONTROL} {...p} /></Wrap>
}
export function Textarea({ label, hint, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId()
  return <Wrap label={label} hint={hint} id={id}><textarea id={id} rows={3} className={CONTROL} {...p} /></Wrap>
}
export function Select({ label, options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: (string | number | { value: string; label: string })[] }) {
  const id = useId()
  return (
    <Wrap label={label} id={id}>
      <select id={id} className={CONTROL} {...p}>
        {options.map((o) => {
          const v = typeof o === 'object' ? o : { value: String(o), label: String(o).charAt(0).toUpperCase() + String(o).slice(1) }
          return <option key={v.value} value={v.value}>{v.label}</option>
        })}
      </select>
    </Wrap>
  )
}
export const Toggle = ({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className={`flex items-center gap-2 text-sm ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
    <input type="checkbox" className="size-4 accent-(--primary)" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
)
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>{children}</div>
)
export const PageTitle = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
    {children}
  </div>
)
export const Skeleton = ({ rows = 3 }: { rows?: number }) => (
  <div className="space-y-3" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-raised" />)}
  </div>
)
export const EmptyState = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
    <Inbox className="mb-3 text-muted" />
    <p className="font-medium">{title}</p>
    <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
    {children && <div className="mt-4">{children}</div>}
  </div>
)
export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/50 bg-surface p-4 text-sm">
    <AlertTriangle className="shrink-0 text-danger" size={18} />
    <span className="flex-1">{message}</span>
    {onRetry && <Button variant="secondary" small onClick={onRetry}>Try again</Button>}
  </div>
)
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-5 text-fg backdrop:bg-black/60">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <Button variant="ghost" small onClick={onClose} aria-label="Close"><X size={16} /></Button>
      </div>
      {children}
    </dialog>
  )
}
export const Tabs = ({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (t: string) => void }) => (
  <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1">
    {tabs.map((t) => (
      <button key={t} role="tab" aria-selected={t === value} onClick={() => onChange(t)}
        className={`rounded-lg px-3 py-1.5 text-sm whitespace-nowrap ${t === value ? 'bg-primary text-white' : 'text-muted hover:text-fg'}`}>{t}</button>
    ))}
  </div>
)
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  const { toast } = useApp()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard API needs HTTPS or localhost; fall back to a hidden textarea.
      const area = document.createElement('textarea')
      area.value = text
      ;(document.querySelector('dialog[open]') ?? document.body).appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      if (!ok) return toast('Could not copy. Select the text and copy it manually.', true)
    }
    setDone(true); toast('Copied to clipboard')
    setTimeout(() => setDone(false), 1500)
  }
  return <Button variant="secondary" small onClick={copy}>{done ? <Check size={14} /> : <Copy size={14} />}{label}</Button>
}
export const Logo = () => (
  <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
    <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-primary to-electric text-white"><Sparkles size={16} /></span>
    CreatorMind AI
  </span>
)
export const Sources = ({ items }: { items?: { url: string; title: string }[] }) =>
  items?.length ? (
    <div className="text-xs">
      <p className="mb-1 font-medium text-muted">Web sources</p>
      <ul className="space-y-1">{items.map((s) => <li key={s.url}><a className="break-all text-link underline" href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a></li>)}</ul>
    </div>
  ) : null
