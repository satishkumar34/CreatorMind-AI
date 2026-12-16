export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

export async function api<T = any>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { body, method = body ? 'POST' : 'GET' } = options
  const form = body instanceof FormData
  let res: Response
  try {
    res = await fetch('/api' + path, {
      method, credentials: 'same-origin',
      headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('cm:logout'))
    throw new ApiError(data?.error?.message ?? `Request failed (${res.status}).`, res.status)
  }
  return data as T
}
