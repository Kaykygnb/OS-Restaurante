/**
 * Cliente HTTP de usuários.
 * Backend: `/api/usuarios`
 */

import { API_BASE } from '../config'
import { api } from '../http'
import type {
  AtualizarUsuarioBody,
  AvataresUsuarioResposta,
  CatalogoPermissoesApi,
  CriarUsuarioBody,
  UsuarioApi,
} from './tipos'

export type {
  AtualizarUsuarioBody,
  AvatarUsuarioPreset,
  AvataresUsuarioResposta,
  CatalogoPermissoesApi,
  CriarUsuarioBody,
  PermissaoGrupoApi,
  PermissaoPresetApi,
  UsuarioApi,
} from './tipos'

/** Avatar 128×128 (contrato com o backend). */
export const AVATAR_LADO_PX = 128

/** Resolve `/avatars/...` → URL absoluta do servidor (fora de `/api`). */
export function urlAvatarUsuario(caminho?: string | null): string | null {
  if (!caminho) return null
  if (/^https?:\/\//i.test(caminho) || caminho.startsWith('data:')) {
    return caminho
  }
  const origem = API_BASE.replace(/\/api\/?$/, '')
  return `${origem}${caminho.startsWith('/') ? '' : '/'}${caminho}`
}

export function loginUsuario(body: { login: string; senha: string }) {
  return api<UsuarioApi>('/usuarios/login', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listarUsuarios(todas = false) {
  return api<UsuarioApi[]>(`/usuarios${todas ? '?todas=1' : ''}`)
}

export function listarAvataresUsuario() {
  return api<AvataresUsuarioResposta>('/usuarios/avatares')
}

export function listarCatalogoPermissoes() {
  return api<CatalogoPermissoesApi>('/usuarios/permissoes')
}

export function criarUsuario(body: CriarUsuarioBody) {
  return api<UsuarioApi>('/usuarios', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarUsuario(
  id: number | string,
  body: AtualizarUsuarioBody,
) {
  return api<UsuarioApi>(`/usuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

/** Perfil do operador logado (não altera permissões). */
export function atualizarMeuPerfil(
  body: Pick<AtualizarUsuarioBody, 'nome' | 'senha' | 'imageUrl'>,
) {
  return api<UsuarioApi>('/usuarios/me', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function removerUsuario(id: number | string) {
  return api<UsuarioApi>(`/usuarios/${id}`, { method: 'DELETE' })
}
