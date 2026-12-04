import { api } from '../../http'
import type { CategoriaApi } from './tipos'

/** Busca uma categoria pelo id (ativa, pausada ou excluída, se ainda existir). */
export function buscarCategoria(id: number | string) {
  return api<CategoriaApi>(`/categorias/${id}`)
}
