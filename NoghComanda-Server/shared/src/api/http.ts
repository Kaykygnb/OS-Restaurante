import { API_BASE } from './config'

/** Ordem das chaves de sessão — admin prioriza conta; usuário prioriza operador. */
const KEYS_ADMIN = ['gerently-painel-conta', 'nogh-sessao-operador'] as const
const KEYS_USUARIO = ['nogh-sessao-operador', 'gerently-painel-conta'] as const

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function keysSessao(): readonly string[] {
  const modo = String(import.meta.env.VITE_APP_MODO || '').toLowerCase()
  return modo === 'admin' ? KEYS_ADMIN : KEYS_USUARIO
}

function lerTokenAuth(): string | null {
  try {
    for (const key of keysSessao()) {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const o = JSON.parse(raw) as { token?: unknown }
      if (typeof o?.token === 'string' && o.token.trim()) return o.token.trim()
    }
  } catch {
    /* ignore */
  }
  return null
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  const token = lerTokenAuth()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    })
  } catch (err) {
    const causa =
      err instanceof Error && 'cause' in err
        ? String((err as Error & { cause?: unknown }).cause ?? '')
        : ''
    const detalhe =
      causa.includes('bad port') || API_BASE.includes(':6666')
        ? ` Porta bloqueada pelo navegador. Use outra porta (ex.: 3001), não 6666.`
        : ''
    throw new ApiError(
      0,
      `Não foi possível conectar em ${API_BASE}.${detalhe}`,
    )
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    if (res.status === 401 && token) {
      try {
        for (const key of keysSessao()) localStorage.removeItem(key)
        localStorage.removeItem('nogh_turno_operador')
      } catch {
        /* ignore */
      }
    }
    const mensagem =
      typeof data?.erro === 'string' ? data.erro : 'Erro na comunicação com a API'
    throw new ApiError(res.status, mensagem)
  }

  return data as T
}
