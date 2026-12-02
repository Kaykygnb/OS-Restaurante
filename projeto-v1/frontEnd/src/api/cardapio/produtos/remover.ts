import { api } from '../../http'
import type { ProdutoApi } from './tipos'

/** Soft-delete: status=false no produto. */
export function removerProduto(id: number | string) {
  return api<ProdutoApi>(`/produtos/${id}`, {
    method: 'DELETE',
  })
}
