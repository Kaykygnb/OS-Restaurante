import { api } from '../../http'
import type { CriarTamanhoBody, TamanhoApi } from './tipos'

export type AtualizarTamanhoBody = {
  nome?: string
  precoCentavos?: number
  codigoBarras?: string | null
  custoMedioCentavos?: number | null
  status?: boolean
}

/** POST /produtos/:id/tamanhos */
export function criarTamanhoProduto(
  produtoId: number | string,
  body: CriarTamanhoBody,
) {
  return api<TamanhoApi>(`/produtos/${produtoId}/tamanhos`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** PUT /produtos/:id/tamanhos/:tamanhoId */
export function atualizarTamanhoProduto(
  produtoId: number | string,
  tamanhoId: number | string,
  body: AtualizarTamanhoBody,
) {
  return api<TamanhoApi>(`/produtos/${produtoId}/tamanhos/${tamanhoId}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

/** DELETE /produtos/:id/tamanhos/:tamanhoId (soft-delete) */
export function removerTamanhoProduto(
  produtoId: number | string,
  tamanhoId: number | string,
) {
  return api<TamanhoApi>(`/produtos/${produtoId}/tamanhos/${tamanhoId}`, {
    method: 'DELETE',
  })
}
