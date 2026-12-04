/**
 * Cliente HTTP de formas de pagamento.
 * Backend: `/api/formas-pagamento`
 */

import { api } from '../http'
import type { FormaPagamentoApi } from './tipos'

export type { FormaPagamentoApi, FormaPagamentoCodigoApi } from './tipos'

export function listarFormasPagamento(todas = false) {
  return api<FormaPagamentoApi[]>(
    `/formas-pagamento${todas ? '?todas=1' : ''}`,
  )
}
