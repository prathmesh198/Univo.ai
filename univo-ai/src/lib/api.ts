/**
 * Simple REST API helper for UNIVO.AI frontend.
 * Supports configurable VITE_API_URL for cloud deployments and relative '/api' paths in Docker/Vite.
 */

const TOKEN_KEY = 'univo_token'
const DEFAULT_PROD_API = 'https://univo-ai-backend.onrender.com'
const envApiUrl = (import.meta as any).env?.VITE_API_URL
const API_BASE = (
  envApiUrl !== undefined ? envApiUrl : (import.meta as any).env?.PROD ? DEFAULT_PROD_API : ''
).replace(/\/$/, '')

export interface UserSession {
  id: number
  user_id: number
  name: string
  email: string
  role_title?: string
  location?: string
  bio?: string
  skills?: string[]
}

/** Build a full API URL from a relative backend route path. */
export function buildApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  return `${API_BASE}${path}`
}

/** Read the saved JWT token from localStorage. */
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

/** Save or clear the JWT token in localStorage. */
export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

/** Send a JSON HTTP request to the backend and throw a readable error message on failure. */
export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let res: Response
  try {
    res = await fetch(buildApiUrl(path), { ...options, headers })
  } catch {
    throw new Error('Unable to connect to backend server. If on Render free tier, wait 20-30s for it to wake up and try again.')
  }
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.detail || data.message || `Request failed (${res.status})`)
  }
  return data as T
}

/** Upload a multipart FormData payload (files or ZIP archives) with auth header. */
export async function uploadFormData<T = any>(path: string, formData: FormData): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(buildApiUrl(path), {
    method: 'POST',
    headers,
    body: formData,
  })
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.detail || data.message || `Upload failed (${res.status})`)
  }
  return data as T
}

/** Download a protected file version using the Bearer token and trigger browser save. */
export async function downloadProtectedFile(fileId: number, filename: string, version?: number): Promise<void> {
  const token = getToken()
  const query = version ? `?version=${version}` : ''
  const res = await fetch(buildApiUrl(`/api/files/${fileId}/download${query}`), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Download failed')
  }

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
