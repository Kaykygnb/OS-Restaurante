import { api } from '../../http'
import type { CategoriaApi } from './tipos'

export type RemoverCategoriaOpcoes = {
  /** Move os produtos para esta categoria antes de excluir. Sem isso, soft-deleta os produtos. */
  moverParaId?: number | string
}

export type RemoverCategoriaResposta = CategoriaApi & {
  produtosAfetados: number
  produtosMovidos: boolean
  moverParaId: number | null
}

/**
 * Soft-delete da categoria.
 * Sem `moverParaId`: soft-deleta também os produtos ativos da categoria.
 * Com `moverParaId`: move os produtos e só exclui a categoria.
 */
export function removerCategoria(
  id: number | string,
  opcoes?: RemoverCategoriaOpcoes,
) {
  return api<RemoverCategoriaResposta>(`/categorias/${id}`, {
    method: 'DELETE',
    body: JSON.stringify(
      opcoes?.moverParaId != null ? { moverParaId: opcoes.moverParaId } : {},
    ),
  })
}
