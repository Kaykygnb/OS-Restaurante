/**
 * Cliente HTTP de operação.
 * Backend: `/api/operacao`
 */

import { api } from '../http'
import type { AtualizarOperacaoBody, OperacaoApi } from './tipos'

export type {
  AtualizarOperacaoBody,
  OperacaoApi,
  StatusFluxoApi,
} from './tipos'

export function buscarOperacao() {
  return api<OperacaoApi>('/operacao')
}

export function atualizarOperacao(body: AtualizarOperacaoBody) {
  return api<OperacaoApi>('/operacao', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
