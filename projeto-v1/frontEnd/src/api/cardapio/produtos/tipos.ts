/**
 * Tipos do cliente de produtos do Cardápio.
 * Espelham os models Prisma `produto` + `tamanho` no Gerently.
 */

export type TipoProdutoApi = 'ITEM' | 'COMBO'

/** Tamanho/variante devolvido pela API (sem foto). */
export type TamanhoApi = {
  id: number
  nome: string
  precoCentavos: number
  custoMedioCentavos: number | null
  codigo: string
  codigoBarras: string | null
  status: boolean
  produtoId: number
  createdAt: string
  updatedAt: string
}

/** Produto com tamanhos aninhados. */
export type ProdutoApi = {
  id: number
  nome: string
  descricao: string | null
  imageUrl: string | null
  status: boolean
  tipo: TipoProdutoApi
  /** true = exige preparo; false = pronto p/ venda */
  exigePreparo: boolean
  categoriaId: number
  tamanhos: TamanhoApi[]
  createdAt: string
  updatedAt: string
}

export type CriarTamanhoBody = {
  nome: string
  precoCentavos: number
  /** Se omitir/vazio, o backend gera o próximo código PDV. */
  codigo?: string
  codigoBarras?: string | null
  custoMedioCentavos?: number | null
}

export type CriarProdutoBody = {
  nome: string
  categoriaId: number | string
  tipo?: TipoProdutoApi
  descricao?: string | null
  imageUrl?: string | null
  exigePreparo?: boolean
  tamanhos: CriarTamanhoBody[]
}

export type AtualizarProdutoBody = {
  nome?: string
  descricao?: string | null
  imageUrl?: string | null
  status?: boolean
  tipo?: TipoProdutoApi
  exigePreparo?: boolean
  categoriaId?: number | string
}
