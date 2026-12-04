import { api } from '../../http'
import type { ProdutoApi } from './tipos'

/**
 * Lista produtos (+ tamanhos).
 * @param opts.todas - inclui pausados
 * @param opts.categoriaId - filtra por categoria
 */
export function listarProdutos(opts: {
  todas?: boolean
  categoriaId?: number | string
} = {}) {
  const params = new URLSearchParams()
  if (opts.todas) params.set('todas', '1')
  if (opts.categoriaId != null) params.set('categoriaId', String(opts.categoriaId))
  const query = params.toString()
  return api<ProdutoApi[]>(`/produtos${query ? `?${query}` : ''}`)
}
