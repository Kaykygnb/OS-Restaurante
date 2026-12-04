import { api } from '../../http'
import type { AtualizarGrupoExtraBody, GrupoExtraApi } from './tipos'

export function atualizarGrupoExtra(
  id: number | string,
  body: AtualizarGrupoExtraBody,
) {
  return api<GrupoExtraApi>(`/grupos-extras/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
