/**
 * Cliente HTTP de mesas.
 * Backend: `/api/mesas`
 */

import { api } from '../http'
import type { AtualizarMesaBody, CriarMesaBody, MesaApi } from './tipos'

export type {
  AtualizarMesaBody,
  CriarMesaBody,
  MesaApi,
  OcupacaoMesaApi,
} from './tipos'

export function listarMesas(todas = false) {
  return api<MesaApi[]>(`/mesas${todas ? '?todas=1' : ''}`)
}

/** Garante mesas ativas 1..N. */
export function definirQuantidadeMesas(quantidade: number) {
  return api<MesaApi[]>('/mesas/quantidade', {
    method: 'PUT',
    body: JSON.stringify({ quantidade }),
  })
}

export function criarMesa(body: CriarMesaBody) {
  return api<MesaApi>('/mesas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarMesa(id: number | string, body: AtualizarMesaBody) {
  return api<MesaApi>(`/mesas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function removerMesa(id: number | string) {
  return api<MesaApi>(`/mesas/${id}`, { method: 'DELETE' })
}
