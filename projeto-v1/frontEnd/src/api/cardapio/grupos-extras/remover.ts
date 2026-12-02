import { api } from '../../http'
import type { GrupoExtraApi } from './tipos'

export function removerGrupoExtra(id: number | string) {
  return api<GrupoExtraApi>(`/grupos-extras/${id}`, {
    method: 'DELETE',
  })
}
