/**
 * Cliente HTTP de vendas.
 * Backend: `/api/vendas`
 */

import { api } from '../http'
import type {
  AbrirVendaBody,
  AtualizarVendaBody,
  EnviarPedidoBody,
  EnviarPedidoResposta,
  ListarVendasParams,
  RegistrarPagamentoBody,
  StatusPedidoApi,
  VendaApi,
} from './tipos'

export type {
  AbrirVendaBody,
  AtualizarVendaBody,
  EnviarPedidoBody,
  EnviarPedidoResposta,
  ItemPedidoBody,
  ItemPedidoExtraBody,
  ListarVendasParams,
  PagamentoApi,
  PedidoApi,
  PedidoItemApi,
  PedidoItemExtraApi,
  RegistrarPagamentoBody,
  StatusPedidoApi,
  StatusVendaApi,
  TipoVendaApi,
  TotaisVendaApi,
  VendaApi,
} from './tipos'

export function listarVendas(params: ListarVendasParams = {}) {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  if (params.tipo) q.set('tipo', params.tipo)
  if (params.todas) q.set('todas', '1')
  const qs = q.toString()
  return api<VendaApi[]>(`/vendas${qs ? `?${qs}` : ''}`)
}

export function buscarVenda(id: number | string) {
  return api<VendaApi>(`/vendas/${id}`)
}

export function abrirVenda(body: AbrirVendaBody) {
  return api<VendaApi>('/vendas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarVenda(id: number | string, body: AtualizarVendaBody) {
  return api<VendaApi>(`/vendas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function enviarPedido(id: number | string, body: EnviarPedidoBody) {
  return api<EnviarPedidoResposta>(`/vendas/${id}/pedidos`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarStatusPedido(
  vendaId: number | string,
  pedidoId: number | string,
  status: StatusPedidoApi,
) {
  return api<VendaApi>(`/vendas/${vendaId}/pedidos/${pedidoId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })
}

export function cancelarItem(
  vendaId: number | string,
  pedidoId: number | string,
  itemId: number | string,
  motivo?: string,
) {
  return api<VendaApi>(
    `/vendas/${vendaId}/pedidos/${pedidoId}/itens/${itemId}/cancelar`,
    {
      method: 'POST',
      body: JSON.stringify({ motivo: motivo ?? null }),
    },
  )
}

export function registrarPagamento(
  id: number | string,
  body: RegistrarPagamentoBody,
) {
  return api<VendaApi>(`/vendas/${id}/pagamentos`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fecharVenda(id: number | string) {
  return api<VendaApi>(`/vendas/${id}/fechar`, { method: 'POST' })
}

export function cancelarVenda(id: number | string, motivo?: string) {
  return api<VendaApi>(`/vendas/${id}/cancelar`, {
    method: 'POST',
    body: JSON.stringify({ motivo: motivo ?? null }),
  })
}
