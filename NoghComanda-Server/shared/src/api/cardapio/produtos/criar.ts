import { api } from '../../http'
import type { CriarProdutoBody, ProdutoApi } from './tipos'

/**
 * Cria produto + tamanhos em uma chamada.
 * Pode falhar com 400 (validação) ou 404 (categoria inexistente).
 */
export function criarProduto(body: CriarProdutoBody) {
  return api<ProdutoApi>('/produtos', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
