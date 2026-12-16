export type User = { id: number; username: string; email: string; created_at: string }
export type Prefs = { preferred_language: string; preferred_platform: string; preferred_tone: string; theme: 'dark' | 'light' | 'system' }
export type Status = { ai_configured: boolean; model: string | null; web_search: boolean; code_interpreter: boolean }
export type Source = { url: string; title: string }
export type Step = { tool: string; label: string; code?: string }
export type Kind = 'caption' | 'hashtags' | 'description' | 'title' | 'script' | 'ideas' | 'repurpose'
export type Content = {
  id: number; content_type: string; platform: string; category: string; topic: string
  input_parameters: Record<string, unknown>; generated_output: any; created_at: string; updated_at: string
}
export type Message = {
  id: number; role: 'user' | 'assistant'; message: string; sources?: Source[]; steps?: Step[]
  files?: { id: number; filename: string }[]; attachments?: string[]
}
