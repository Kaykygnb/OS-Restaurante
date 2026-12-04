const STORAGE_KEY = 'nogh_api_base'

/**
 * Dev Server (Vite): proxy /api → :4000.
 * Client Electron: ?api=http://IP:4000/api (grava no localStorage).
 * Prod: mesmo host → /api.
 */
const DEFAULT_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

function normalizarBase(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

function lerQueryApi(): string | null {
  try {
    const q = new URLSearchParams(window.location.search)
    const api = q.get('api')
    return api ? normalizarBase(api) : null
  } catch {
    return null
  }
}

function lerStorage(): string | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v ? normalizarBase(v) : null
  } catch {
    return null
  }
}

const apiDaQuery = lerQueryApi()
if (apiDaQuery) {
  try {
    localStorage.setItem(STORAGE_KEY, apiDaQuery)
  } catch {
    /* ignore */
  }
}

/** Base atual da API (`…/api`). Pode mudar em runtime (troca de porta). */
export let API_BASE =
  apiDaQuery ?? lerStorage() ?? normalizarBase(DEFAULT_BASE)

export function getApiBase(): string {
  return API_BASE
}

export function setApiBase(url: string): void {
  API_BASE = normalizarBase(url)
  try {
    localStorage.setItem(STORAGE_KEY, API_BASE)
  } catch {
    /* ignore */
  }
}

/** Atualiza só a porta, mantendo host e path `/api`. */
export function setApiPorta(porta: number): string {
  const base =
    API_BASE.startsWith('http')
      ? API_BASE
      : `${window.location.origin}${API_BASE.startsWith('/') ? '' : '/'}${API_BASE}`
  const u = new URL(base)
  u.port = String(porta)
  if (!u.pathname || u.pathname === '/') u.pathname = '/api'
  const next = normalizarBase(u.toString())
  setApiBase(next)
  return next
}
