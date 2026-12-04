/** Espelha `operacao` no Gerently (fluxos já parseados como array). */

export type StatusFluxoApi =
  | 'RECEBIDO'
  | 'PREPARO'
  | 'PRONTO'
  | 'EM_EXPEDICAO'
  | 'AGUARDANDO_RETIRADA'
  | 'SAIU'
  | 'ENTREGUE'
  | 'FINALIZADO'

export type OperacaoApi = {
  id: number
  aceitaMesa: boolean
  aceitaBalcao: boolean
  aceitaEntrega: boolean
  aceitaRetirada: boolean
  pularPreparoNoDelivery: boolean
  /** Sempre RECEBIDO … FINALIZADO. CANCELADO não entra na lista. */
  fluxoMesaBalcao: StatusFluxoApi[]
  fluxoEntrega: StatusFluxoApi[]
  fluxoRetirada: StatusFluxoApi[]
  createdAt: string
  updatedAt: string
}

export type AtualizarOperacaoBody = {
  aceitaMesa?: boolean
  aceitaBalcao?: boolean
  aceitaEntrega?: boolean
  aceitaRetirada?: boolean
  pularPreparoNoDelivery?: boolean
  fluxoMesaBalcao?: StatusFluxoApi[]
  fluxoEntrega?: StatusFluxoApi[]
  fluxoRetirada?: StatusFluxoApi[]
}
