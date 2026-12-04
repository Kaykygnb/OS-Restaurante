/** Modelos locais da página Catálogo (UI). */

export type ItemTipo = 'item' | 'combo'
export type ModoProduto = 'preparo' | 'pronto'
export type Aba = 'produtos' | 'adicionais' | 'complementos'
export type VistaItens = 'lista' | 'cards'
export type TipoExtra = 'adicionais' | 'complementos'

/** Tamanho/variante. Sem foto — foto fica no produto/extra. */
export type Tamanho = {
  id: string
  nome: string
  codigo: string
  codigoBarras: string | null
  custoMedioCentavos: number | null
  precoCentavos: number
  pausado: boolean
}

/** Linha da composição de um combo (UI). */
export type ComboComposicaoItem = {
  id: string
  tamanhoId: string
  itemProdutoId: string
  quantidade: number
  nomeProduto: string
  nomeTamanho: string
  precoCentavos: number
}

/** Fiscal do produto na UI (vazio = herda padrão da loja). */
export type FiscalProdutoForm = {
  ncm: string
  cest: string
  cfop: string
  csosn: string
  origem: string
  unidade: string
  pisCofinsCst: string
}

export type EstoqueSelo = {
  selo: string
  label: string
  temFicha: boolean
  /** Saldo real do item de estoque (ex.: "12 un"). */
  saldoLabel?: string | null
  /** Quantas vendas este produto ainda aguenta (gargalo). */
  vendasLabel?: string | null
}

export type Item = {
  id: string
  nome: string
  descricao: string
  tipo: ItemTipo
  modo: ModoProduto
  /** Caminho relativo da API (`/uploads/...`). */
  imageUrl?: string | null
  /** URL resolvida para `<img>`. */
  fotoUrl?: string | null
  pausado: boolean
  ncm: string | null
  cest: string | null
  cfop: string | null
  csosn: string | null
  origem: string | null
  unidade: string | null
  pisCofinsCst: string | null
  tamanhos: Tamanho[]
  /** Só COMBO: itens que compõem. */
  composicao?: ComboComposicaoItem[]
  somaSugestaoCentavos?: number
  /** Ligação com estoque (selo na lista). */
  estoque?: EstoqueSelo
}

export type Categoria = {
  id: string
  nome: string
  ordem: number
  /** true quando a API está com status=false. */
  pausado: boolean
  /** Auxiliar: nomes preenchidos ao criar produto nesta categoria. */
  tamanhosPadrao: string[]
  itens: Item[]
}

export type Adicional = {
  id: string
  nome: string
  descricao: string
  imageUrl?: string | null
  fotoUrl?: string | null
  pausado: boolean
  minEscolhas: number
  maxEscolhas: number
  tamanhos: Tamanho[]
}

export type GrupoExtras = {
  id: string
  nome: string
  pausado: boolean
  minEscolhas: number
  maxEscolhas: number
  /** Auxiliar: nomes preenchidos ao criar item neste grupo. */
  tamanhosPadrao: string[]
  categoriaIds: string[]
  exclusoesProdutoIds: string[]
  itens: Adicional[]
}

export type DragAlvo =
  | { tipo: 'categoria'; id: string }
  | { tipo: 'item'; categoriaId: string; id: string }

export type TamanhoForm = {
  id: string
  nome: string
  codigo: string
  codigoBarras: string
  custoTexto: string
  precoTexto: string
}

export type ModalProduto = {
  categoriaId: string
  tipo: ItemTipo
  modo: 'criar' | 'editar'
  itemId?: string
  /** Após criar, abre direto na ficha por tamanho. */
  abaInicial?: 'dados' | 'ficha'
}

export type ModalGrupo = {
  tipo: TipoExtra
  modo: 'criar' | 'editar'
  grupoId?: string
}

export type ModalExtra = {
  tipo: TipoExtra
  modo: 'criar' | 'editar'
  grupoId: string
  itemId?: string
}

export type ModalConfirmacao = {
  titulo: string
  mensagem: string
  confirmarLabel?: string
  onConfirmar: () => void
}
