/** Espelha `formaPagamento` no Gerently. */

export type FormaPagamentoCodigoApi =
  | 'DINHEIRO'
  | 'PIX'
  | 'DEBITO'
  | 'CREDITO'
  | 'VALE'
  | 'OUTRO'

export type FormaPagamentoApi = {
  id: number
  codigo: FormaPagamentoCodigoApi
  nome: string
  status: boolean
  ordem: number
  permiteTroco: boolean
  createdAt: string
  updatedAt: string
}
