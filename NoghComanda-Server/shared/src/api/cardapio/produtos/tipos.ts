/**
 * Tipos do cliente de produtos do Cardápio.
 * Espelham os models Prisma `produto` + `tamanho` (+ composição de combo).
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

/** Item da composição de um COMBO. */
export type ComboComposicaoApi = {
  id: number
  tamanhoId: number
  itemProdutoId: number
  quantidade: number
  nomeProduto: string | null
  nomeTamanho: string | null
  precoCentavos: number
}

/** Fiscal NFC-e do produto (null = herda padrão da loja). */
export type FiscalProdutoApi = {
  ncm: string | null
  cest: string | null
  cfop: string | null
  csosn: string | null
  origem: string | null
  unidade: string | null
  pisCofinsCst: string | null
}

/** Selo Catálogo ↔ Estoque (vindo da API). */
export type EstoqueSeloApi = {
  selo: 'sem_ficha' | 'estoque_ok' | 'com_ficha' | 'parcial' | 'sem_tamanho' | string
  label: string
  temFicha: boolean
  comFicha?: number
  totalTamanhos?: number
  saldoLabel?: string | null
  vendasLabel?: string | null
}

/** Produto com tamanhos aninhados (+ composição se COMBO). */
export type ProdutoApi = {
  id: number
  nome: string
  descricao: string | null
  imageUrl: string | null
  status: boolean
  tipo: TipoProdutoApi
  /** true = exige preparo; false = pronto p/ venda */
  exigePreparo: boolean
  /** Pipeline estoque — se ausente, tratar como sem_ficha. */
  estoque?: EstoqueSeloApi
  categoriaId: number
  ncm: string | null
  cest: string | null
  cfop: string | null
  csosn: string | null
  origem: string | null
  unidade: string | null
  pisCofinsCst: string | null
  tamanhos: TamanhoApi[]
  composicao?: ComboComposicaoApi[]
  /** Soma dos preços dos componentes × qtd (só sugestão). */
  somaSugestaoCentavos?: number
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

export type ComboComposicaoBody = {
  tamanhoId: number | string
  quantidade?: number
}

export type CriarProdutoBody = {
  nome: string
  categoriaId: number | string
  tipo?: TipoProdutoApi
  descricao?: string | null
  imageUrl?: string | null
  exigePreparo?: boolean
  ncm?: string | null
  cest?: string | null
  cfop?: string | null
  csosn?: string | null
  origem?: string | null
  unidade?: string | null
  pisCofinsCst?: string | null
  tamanhos: CriarTamanhoBody[]
  /** Obrigatório se tipo=COMBO. */
  composicao?: ComboComposicaoBody[]
}

export type AtualizarProdutoBody = {
  nome?: string
  descricao?: string | null
  imageUrl?: string | null
  status?: boolean
  tipo?: TipoProdutoApi
  exigePreparo?: boolean
  categoriaId?: number | string
  ncm?: string | null
  cest?: string | null
  cfop?: string | null
  csosn?: string | null
  origem?: string | null
  unidade?: string | null
  pisCofinsCst?: string | null
  composicao?: ComboComposicaoBody[]
}
