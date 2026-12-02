/**
 * Cliente HTTP de itens de grupo (adicional/complemento) + tamanhos.
 * Backend: `/api/extras`
 */

import { api } from '../../http'
import type {
  AtualizarExtraBody,
  AtualizarTamanhoExtraBody,
  CriarExtraBody,
  CriarTamanhoExtraBody,
  ExtraApi,
  TamanhoExtraApi,
} from './tipos'

export type {
  AtualizarExtraBody,
  AtualizarTamanhoExtraBody,
  CriarExtraBody,
  CriarTamanhoExtraBody,
  ExtraApi,
  TamanhoExtraApi,
} from './tipos'

export function listarExtras(opts: {
  grupoExtraId?: number | string
  todas?: boolean
} = {}) {
  const params = new URLSearchParams()
  if (opts.grupoExtraId != null) {
    params.set('grupoExtraId', String(opts.grupoExtraId))
  }
  if (opts.todas) params.set('todas', '1')
  const query = params.toString()
  return api<ExtraApi[]>(`/extras${query ? `?${query}` : ''}`)
}

export function criarExtra(body: CriarExtraBody) {
  return api<ExtraApi>('/extras', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarExtra(id: number | string, body: AtualizarExtraBody) {
  return api<ExtraApi>(`/extras/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function removerExtra(id: number | string) {
  return api<ExtraApi>(`/extras/${id}`, {
    method: 'DELETE',
  })
}

export function criarTamanhoExtra(
  extraId: number | string,
  body: CriarTamanhoExtraBody,
) {
  return api<TamanhoExtraApi>(`/extras/${extraId}/tamanhos`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarTamanhoExtra(
  extraId: number | string,
  tamanhoId: number | string,
  body: AtualizarTamanhoExtraBody,
) {
  return api<TamanhoExtraApi>(`/extras/${extraId}/tamanhos/${tamanhoId}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function removerTamanhoExtra(
  extraId: number | string,
  tamanhoId: number | string,
) {
  return api<TamanhoExtraApi>(`/extras/${extraId}/tamanhos/${tamanhoId}`, {
    method: 'DELETE',
  })
}
