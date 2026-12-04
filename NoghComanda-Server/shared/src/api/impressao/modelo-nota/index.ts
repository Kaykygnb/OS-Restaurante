/**
 * Cliente HTTP do layout da nota não fiscal.
 * Backend: `/api/modelo-nota`
 */

import { api } from '../../http'
import type { AtualizarModeloNotaBody, ModeloNotaApi } from './tipos'

export type { AtualizarModeloNotaBody, ModeloNotaApi } from './tipos'

export function obterModeloNota() {
  return api<ModeloNotaApi>('/modelo-nota')
}

export function atualizarModeloNota(body: AtualizarModeloNotaBody) {
  return api<ModeloNotaApi>('/modelo-nota', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
