import { api } from '../../http'
import type { CategoriaApi } from './tipos' // * Importando o tipo de dados personalizado CategoriaApi do arquivo ./tipos.ts

/**
 * Lista categorias.
 *
 * @param todas - `false` (default): só ativas (`status=true`).
 *                `true`: ativas + pausadas (Cardápio usa para mostrar pausadas).
 *                Excluídas (`Nome.__del.id`) nunca vêm na lista.
 */
export function listarCategorias(todas = false) { // * Função que lista as categorias
  const query = todas ? '?todas=1' : ''
  return api<CategoriaApi[]>(`/categorias${query}`)
}
