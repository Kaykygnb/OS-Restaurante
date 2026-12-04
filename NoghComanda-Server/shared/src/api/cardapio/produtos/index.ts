/**
 * Cliente HTTP de produtos do Cardápio (projeto-v1).
 * Backend: Gerently `/api/produtos` (+ tamanhos aninhados).
 */

export type {
  AtualizarProdutoBody,
  CriarProdutoBody,
  CriarTamanhoBody,
  ProdutoApi,
  TamanhoApi,
  TipoProdutoApi,
} from './tipos'

export { listarProdutos } from './listar'
export { criarProduto } from './criar'
export { atualizarProduto } from './atualizar'
export { removerProduto } from './remover'
export {
  atualizarTamanhoProduto,
  criarTamanhoProduto,
  removerTamanhoProduto,
} from './tamanhos'
export type { AtualizarTamanhoBody } from './tamanhos'
