import { api } from '../../http'
/*
 Essa linha é um helper(função que ajuda a fazer a requisição) que junta a API_BASE + path(localhost:4000/api/categorias)
 faz fetch e retorna o resultado em formato JSON
 se der erro HTTP, joga um ApiError com status HTTP e message do backend ({erro: "..."})
*/
import type { CategoriaApi, CriarCategoriaBody } from './tipos'

/**
 * Cria uma categoria nova, sempre ativa (`status: true`).
 *
 * Pode falhar com:
 * - 400 → nome curto / vazio
 * - 409 → já existe ativa ou pausada com o mesmo nome (case-insensitive)
 */
export function criarCategoria(body: CriarCategoriaBody) {
  return api<CategoriaApi>('/categorias', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
