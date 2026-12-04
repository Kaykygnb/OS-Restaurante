import { api } from '../../http'
import type { GrupoExtraApi } from './tipos'

export type RemoverGrupoExtraOpcoes = {
  /** Move os itens para este grupo (mesmo tipo) antes de excluir. */
  moverParaId?: number | string
}

export type RemoverGrupoExtraResposta = Pick<
  GrupoExtraApi,
  'id' | 'nome' | 'tipo'
> & {
  status: boolean
  itensAfetados: number
  itensMovidos: boolean
  moverParaId: number | null
  excluido: boolean
}

/**
 * Exclui o grupo.
 * Sem `moverParaId`: apaga grupo e itens.
 * Com `moverParaId`: move os itens e apaga só o grupo.
 */
export function removerGrupoExtra(
  id: number | string,
  opcoes?: RemoverGrupoExtraOpcoes,
) {
  return api<RemoverGrupoExtraResposta>(`/grupos-extras/${id}`, {
    method: 'DELETE',
    body: JSON.stringify(
      opcoes?.moverParaId != null ? { moverParaId: opcoes.moverParaId } : {},
    ),
  })
}
