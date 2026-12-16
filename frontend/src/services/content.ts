import type { Kind } from '../types'

export const PLATFORMS = [
  { value: 'instagram', label: 'Instagram' }, { value: 'facebook', label: 'Facebook' }, { value: 'youtube', label: 'YouTube' },
]
export const CATEGORIES = ['Dance', 'Fashion', 'Travel', 'Gaming', 'Lifestyle', 'Comedy', 'Education', 'Technology', 'Food', 'AI Animation', 'Events', 'Entertainment']
export const TONES = ['professional', 'funny', 'emotional', 'energetic', 'inspirational', 'casual', 'stylish', 'storytelling']
export const LANGUAGES = ['English', 'Hindi', 'Hinglish', 'Punjabi', 'Tamil', 'Telugu', 'Bengali', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Urdu', 'Spanish', 'French', 'German', 'Portuguese', 'Arabic']
export const TYPES = ['caption', 'hashtags', 'description', 'title', 'script', 'ideas', 'repurpose', 'note']
export const cap = (s: string) => (s === 'youtube' ? 'YouTube' : s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' '))

export type Section = { key: string; heading: string; text: string; platform: string; group?: string }
const REPURPOSE = { instagram_reels: ['instagram', 'Instagram Reels'], facebook_reels: ['facebook', 'Facebook Reels'], youtube_shorts: ['youtube', 'YouTube Shorts'] } as const
const tags = (t?: string[]) => (t ?? []).join(' ')

/** Turns any generator result into editable, copyable blocks. */
export function toSections(kind: Kind | string, d: any, platform: string): Section[] {
  if (!d) return []
  if (typeof d.text === 'string') return [{ key: 'text', heading: 'Content', text: d.text, platform }]
  const out: Section[] = []
  const add = (key: string, heading: string, text: string, p = platform, group?: string) => {
    if (text) out.push({ key, heading, text, platform: p, group })
  }
  if (kind === 'caption') {
    d.variations?.forEach((v: any, i: number) => add(`v${i}`, `Caption ${i + 1} · ${v.style}`, v.text))
    add('tags', 'Suggested hashtags', tags(d.hashtags))
  } else if (kind === 'hashtags') {
    for (const [k, label] of [['niche', 'Niche'], ['broad', 'Broad'], ['topic_specific', 'Topic-specific'], ['community', 'Community']])
      add(k, label, tags(d[k]))
  } else if (kind === 'description') {
    add('intro', 'Introduction', d.introduction)
    add('body', 'Main description', d.body)
    add('cta', 'Call to action', d.call_to_action)
    add('keywords', 'Keywords', (d.keywords ?? []).join(', '))
    add('tags', 'Hashtags', tags(d.hashtags))
  } else if (kind === 'title') {
    d.titles?.forEach((t: any, i: number) => add(`t${i}`, `Title ${i + 1} · ${t.angle}`, t.text))
  } else if (kind === 'script') {
    add('hook', `Opening hook · ${d.hook?.seconds}s`, d.hook?.text)
    d.scenes?.forEach((s: any, i: number) => add(`s${i}`, `Scene ${i + 1} · ${s.start_second}–${s.end_second}s`,
      [`Visual: ${s.visual}`, s.voiceover && `Voiceover: ${s.voiceover}`, s.on_screen_text && `On screen: ${s.on_screen_text}`].filter(Boolean).join('\n')))
    add('closing', 'Closing statement', d.closing)
    add('cta', 'Call to action', d.call_to_action)
  } else if (kind === 'ideas') {
    d.ideas?.forEach((x: any, i: number) => add(`i${i}`, `Idea ${i + 1} · ${x.title}`,
      `${x.title}\n\nConcept: ${x.concept}\nHook: ${x.hook}\nFormat: ${x.video_format}\nDuration: ${x.suggested_duration}\nCaption idea: ${x.caption_concept}`))
  } else if (kind === 'repurpose') {
    for (const [k, [p, label]] of Object.entries(REPURPOSE)) {
      const v = d[k]
      if (!v) continue
      add(`${k}-title`, 'Title', v.title, p, label)
      add(`${k}-caption`, 'Caption', v.caption, p, label)
      add(`${k}-desc`, 'Description', v.description, p, label)
      add(`${k}-cta`, 'Call to action', v.cta, p, label)
      add(`${k}-tags`, 'Hashtags', tags(v.hashtags), p, label)
    }
  }
  return out
}

export const joinSections = (s: Section[]) => s.map((x) => `${x.group ? x.group + ' · ' : ''}${x.heading}\n${x.text}`).join('\n\n')
