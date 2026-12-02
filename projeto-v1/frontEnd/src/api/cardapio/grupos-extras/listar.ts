import { api } from '../../http'
import type { GrupoExtraApi, TipoGrupoExtraApi } from './tipos'

export function listarGruposExtras(opts: {
  tipo?: TipoGrupoExtraApi
  todas?: boolean
  categoriaId?: number | string
} = {}) {
  const params = new URLSearchParams()
  if (opts.tipo) params.set('tipo', opts.tipo)
  if (opts.todas) params.set('todas', '1')
  if (opts.categoriaId != null) params.set('categoriaId', String(opts.categoriaId))
  const query = params.toString()
  return api<GrupoExtraApi[]>(`/grupos-extras${query ? `?${query}` : ''}`)
}
