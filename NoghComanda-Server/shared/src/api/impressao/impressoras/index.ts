/**
 * Cliente HTTP de impressoras.
 * Backend: `/api/impressoras`
 */

import { API_BASE } from '../../config'
import { api, ApiError } from '../../http'
import type {
  AtualizarImpressoraBody,
  CriarImpressoraBody,
  ImpressoraApi,
  ListarSistemaResposta,
  TesteImpressoraResposta,
} from './tipos'

export type {
  AtualizarImpressoraBody,
  CriarImpressoraBody,
  ImpressoraApi,
  ImpressoraSistemaApi,
  LarguraPapelMm,
  ListarSistemaResposta,
  StatusImpressoraApi,
  TesteImpressoraResposta,
  TipoConexaoApi,
} from './tipos'

export function listarImpressoras(todas = false) {
  return api<ImpressoraApi[]>(`/impressoras${todas ? '?todas=1' : ''}`)
}

/** Impressoras instaladas no SO onde o Gerently roda. */
export function listarImpressorasSistema() {
  return api<ListarSistemaResposta>('/impressoras/sistema')
}

export function criarImpressora(body: CriarImpressoraBody) {
  return api<ImpressoraApi>('/impressoras', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarImpressora(
  id: number | string,
  body: AtualizarImpressoraBody,
) {
  return api<ImpressoraApi>(`/impressoras/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function removerImpressora(id: number | string) {
  return api<ImpressoraApi>(`/impressoras/${id}`, { method: 'DELETE' })
}

export function definirCategoriasImpressora(
  id: number | string,
  categoriaIds: Array<number | string>,
) {
  return api<ImpressoraApi>(`/impressoras/${id}/categorias`, {
    method: 'PUT',
    body: JSON.stringify({ categoriaIds }),
  })
}

/**
 * Teste de conexão. Backend devolve 200 (ok) ou 502 (falha TCP),
 * ambos com `{ ok, mensagem, impressora }`.
 */
export async function testarImpressora(
  id: number | string,
): Promise<TesteImpressoraResposta> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}/impressoras/${id}/teste`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    throw new ApiError(0, `Não foi possível conectar em ${API_BASE}.`)
  }

  const data = (await res.json().catch(() => ({}))) as TesteImpressoraResposta & {
    erro?: string
  }

  if (res.status === 200 || res.status === 502) {
    return {
      ok: Boolean(data.ok),
      mensagem: data.mensagem || (data.ok ? 'OK' : 'Falha no teste'),
      impressora: data.impressora,
    }
  }

  throw new ApiError(
    res.status,
    typeof data.erro === 'string' ? data.erro : 'Falha ao testar impressora',
  )
}
