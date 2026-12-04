/** Tipos do cliente de vendas — espelham o JSON de `servicos/vendas.js`. */

export type TipoVendaApi =
  | 'MESA'
  | 'BALCAO'
  | 'ENTREGA'
  | 'RETIRADA'
  | 'VENDA_RAPIDA'

export type StatusVendaApi = 'ABERTA' | 'FECHADA' | 'CANCELADA'

export type StatusPedidoApi =
  | 'RECEBIDO'
  | 'PREPARO'
  | 'PRONTO'
  | 'EM_EXPEDICAO'
  | 'AGUARDANDO_RETIRADA'
  | 'SAIU'
  | 'ENTREGUE'
  | 'FINALIZADO'
  | 'CANCELADO'

export type TotaisVendaApi = {
  subtotal: number
  desconto: number
  acrescimo: number
  taxaServico: number
  taxaEntrega: number
  total: number
  pago: number
  resto: number
}

export type PedidoItemExtraApi = {
  id: number
  nomeExtra: string
  nomeTamanho: string
  precoCentavos: number
  quantidade: number
  extraId: number | null
  tamanhoExtraId: number | null
  pedidoItemId: number
}

export type PedidoItemApi = {
  id: number
  nomeProduto: string
  nomeTamanho: string
  precoCentavos: number
  quantidade: number
  observacao: string | null
  cancelado: boolean
  canceladoEm: string | null
  canceladoMotivo: string | null
  produtoId: number | null
  tamanhoId: number | null
  pedidoId: number
  extras: PedidoItemExtraApi[]
  createdAt: string
  updatedAt: string
}

export type PedidoApi = {
  id: number
  codigo: string
  status: StatusPedidoApi
  preparoEm: string | null
  prontoEm: string | null
  saiuEm: string | null
  entregueEm: string | null
  finalizadoEm: string | null
  vendaId: number
  itens: PedidoItemApi[]
  createdAt: string
  updatedAt: string
}

export type PagamentoApi = {
  id: number
  valorCentavos: number
  valorRecebidoCentavos: number
  trocoCentavos: number
  estornadoEm: string | null
  estornoMotivo: string | null
  vendaId: number
  formaPagamentoId: number
  formaPagamento?: {
    id: number
    codigo: string
    nome: string
    permiteTroco: boolean
  }
  criadoEm: string
}

export type MesaResumoApi = {
  id: number
  numero: number
  nome: string | null
  status: boolean
  ordem: number
} | null

export type VendaApi = {
  id: number
  codigo: string
  tipo: TipoVendaApi
  status: StatusVendaApi
  clienteNome: string | null
  clienteTelefone: string | null
  clienteEndereco: string | null
  observacao: string | null
  mesaId: number | null
  mesa: MesaResumoApi
  ehAgendado: boolean
  agendadoPara: string | null
  descontoCentavos: number
  acrescimoCentavos: number
  taxaServicoCentavos: number
  taxaServicoAplicada: boolean
  taxaEntregaCentavos: number
  subtotalCentavos: number | null
  totalCentavos: number | null
  abertoEm: string
  fechadoEm: string | null
  canceladoEm: string | null
  canceladoMotivo: string | null
  createdAt: string
  updatedAt: string
  pedidos: PedidoApi[]
  pagamentos: PagamentoApi[]
  totais: TotaisVendaApi
}

export type AbrirVendaBody = {
  tipo: TipoVendaApi
  mesaId?: number
  clienteNome?: string | null
  clienteTelefone?: string | null
  clienteEndereco?: string | null
  observacao?: string | null
  aplicarTaxaServico?: boolean
  taxaEntregaCentavos?: number
  descontoCentavos?: number
  acrescimoCentavos?: number
  ehAgendado?: boolean
  agendadoPara?: string
}

export type AtualizarVendaBody = {
  clienteNome?: string | null
  clienteTelefone?: string | null
  clienteEndereco?: string | null
  observacao?: string | null
  descontoCentavos?: number
  acrescimoCentavos?: number
  taxaEntregaCentavos?: number
  aplicarTaxaServico?: boolean
}

export type ItemPedidoExtraBody = {
  tamanhoExtraId: number
  quantidade?: number
}

export type ItemPedidoBody = {
  tamanhoId: number
  quantidade?: number
  observacao?: string | null
  extras?: ItemPedidoExtraBody[]
}

export type EnviarPedidoBody = {
  itens: ItemPedidoBody[]
}

export type ImpressaoPedidoResposta = {
  status: 'OK' | 'PARCIAL' | 'ERRO' | 'VAZIO' | string
  ok: number
  falhas: number
  avisos: string[]
}

export type EnviarPedidoResposta = {
  pedido: PedidoApi
  venda: VendaApi
  impressao?: ImpressaoPedidoResposta
}

export type RegistrarPagamentoBody = {
  formaPagamentoId: number
  valorCentavos: number
  valorRecebidoCentavos?: number
  /** Turno do operador — amarra o pagamento ao caixa aberto */
  caixaSessaoId?: number | null
}

export type ListarVendasParams = {
  status?: StatusVendaApi
  tipo?: TipoVendaApi
  todas?: boolean
}
