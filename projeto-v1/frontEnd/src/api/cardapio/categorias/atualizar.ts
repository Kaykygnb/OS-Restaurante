import { api } from '../../http'
import type { AtualizarCategoriaBody, CategoriaApi } from './tipos'

/**
 * Atualiza campos da categoria (nome, ordem e/ou status).
 * Usado para editar nome, pausar/despausar e salvar ordem do drag & drop.
 */
export function atualizarCategoria(
  id: number | string,
  body: AtualizarCategoriaBody,
) {
  return api<CategoriaApi>(`/categorias/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
