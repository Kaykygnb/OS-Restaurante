import type { ContaApi } from '../api/conta'

const KEY = 'gerently-painel-conta'

export function lerSessaoConta(): ContaApi | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as ContaApi
    if (!c?.id || !c?.email || !c?.token) return null
    return c
  } catch {
    return null
  }
}

export function gravarSessaoConta(conta: ContaApi) {
  localStorage.setItem(KEY, JSON.stringify(conta))
}

export function limparSessaoConta() {
  localStorage.removeItem(KEY)
}
