export type TipoDocumentoApi =
  | 'PRODUCAO'
  | 'PEDIDO_MESA'
  | 'PEDIDO_BALCAO'
  | 'PEDIDO_ENTREGA'
  | 'PEDIDO_RETIRADA'
  | 'PRE_CONTA'
  | 'COMPROVANTE'
  | 'EXPEDICAO'
  | 'CANCELAMENTO'
  | 'RELATORIO_CAIXA'

export type ModoDocumentoApi = 'AUTOMATICO' | 'MANUAL' | 'NUNCA'

export type DocumentoImpressoraResumo = {
  id: number
  nome: string
  status: boolean
  ultimoStatus: string
}

export type DocumentoImpressaoApi = {
  id: number
  tipo: TipoDocumentoApi
  modo: ModoDocumentoApi
  vias: number
  abreGaveta: boolean
  impressoraId: number | null
  impressora: DocumentoImpressoraResumo | null
  updatedAt: string
}

export type AtualizarDocumentoBody = {
  modo?: ModoDocumentoApi
  vias?: number
  impressoraId?: number | string | null
  abreGaveta?: boolean
}
