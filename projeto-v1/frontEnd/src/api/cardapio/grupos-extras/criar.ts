import { api } from '../../http'
import type { CriarGrupoExtraBody, GrupoExtraApi } from './tipos'

export function criarGrupoExtra(body: CriarGrupoExtraBody) {
  return api<GrupoExtraApi>('/grupos-extras', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
