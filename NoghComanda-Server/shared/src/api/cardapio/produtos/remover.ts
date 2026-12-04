import { api } from '../../http'
import type { ProdutoApi } from './tipos'

/** Soft-delete: status=false + marca `.__del.{id}` (some da lista; ≠ pausar). */
export function removerProduto(id: number | string) {
  return api<ProdutoApi>(`/produtos/${id}`, {
    method: 'DELETE',
  })
}
