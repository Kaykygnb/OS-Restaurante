/**
 * Cliente HTTP das categorias do Cardápio (projeto-v1).
 *
 * Fala com o Gerently em `/api/categorias` (ver `API_BASE` em `../../config`).
 * Erros vêm como `ApiError` (`../../http`) com `status` HTTP e `message` amigável.
 *
 * Arquivos:
 *   tipos.ts      → CategoriaApi e payloads
 *   listar.ts     → GET /
 *   buscar.ts     → GET /:id
 *   criar.ts      → POST /
 *   atualizar.ts  → PUT /:id
 *   remover.ts    → DELETE /:id (opcional moverParaId)
 */

export type {
  AtualizarCategoriaBody,
  CategoriaApi,
  CriarCategoriaBody,
} from './tipos'

export type {
  RemoverCategoriaOpcoes,
  RemoverCategoriaResposta,
} from './remover'

export { listarCategorias } from './listar'
export { buscarCategoria } from './buscar'
export { criarCategoria } from './criar'
export { atualizarCategoria } from './atualizar'
export { removerCategoria } from './remover'
