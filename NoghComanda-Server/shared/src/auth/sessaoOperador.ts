import type { UsuarioApi } from '../api/usuarios'

const KEY = 'nogh-sessao-operador'

export function lerSessaoOperador(): UsuarioApi | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const u = JSON.parse(raw) as UsuarioApi
    if (!u?.id || !u?.login || !u?.token) return null
    if (!Array.isArray(u.permissoes)) u.permissoes = []
    return u
  } catch {
    return null
  }
}

export function gravarSessaoOperador(usuario: UsuarioApi) {
  localStorage.setItem(KEY, JSON.stringify(usuario))
}

export function limparSessaoOperador() {
  localStorage.removeItem(KEY)
}

export function temPermissaoOperador(
  usuario: UsuarioApi | null | undefined,
  chave: string,
): boolean {
  return Boolean(usuario?.permissoes?.includes(chave))
}
