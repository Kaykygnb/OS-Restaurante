import { api } from '../../http'
import type { AtualizarProdutoBody, ProdutoApi } from './tipos'

/** Atualiza campos do produto (não substitui a lista de tamanhos). */
export function atualizarProduto(
  id: number | string,
  body: AtualizarProdutoBody,
) {
  return api<ProdutoApi>(`/produtos/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
