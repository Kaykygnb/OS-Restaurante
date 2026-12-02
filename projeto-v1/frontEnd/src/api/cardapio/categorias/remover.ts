import { api } from '../../http'
import type { CategoriaApi } from './tipos'

/**
 * Soft-delete: marca como inativa e libera o nome no backend.
 * Depois disso a categoria some da listagem da UI.
 */
export function removerCategoria(id: number | string) {
  return api<CategoriaApi>(`/categorias/${id}`, {
    method: 'DELETE',
  })
}
