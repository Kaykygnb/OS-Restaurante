import { ApiError } from '../../api/http'
import type {
  StatusPedidoApi,
  StatusVendaApi,
  TipoVendaApi,
} from '../../api/vendas'

export const LABEL_TIPO: Record<TipoVendaApi, string> = {
  MESA: 'Mesa',
  BALCAO: 'Balcão',
  ENTREGA: 'Entrega',
  RETIRADA: 'Retirada',
  VENDA_RAPIDA: 'Venda rápida',
}

export const LABEL_STATUS_VENDA: Record<StatusVendaApi, string> = {
  ABERTA: 'Aberta',
  FECHADA: 'Fechada',
  CANCELADA: 'Cancelada',
}

export function tempoAbertoCurto(iso: string) {
  try {
    const ms = Date.now() - new Date(iso).getTime()
    if (!Number.isFinite(ms) || ms < 0) return ''
    const min = Math.floor(ms / 60000)
    if (min < 1) return 'agora'
    if (min < 60) return `${min} min`
    const h = Math.floor(min / 60)
    const m = min % 60
    return m ? `${h}h ${m}m` : `${h}h`
  } catch {
    return ''
  }
}

export function contarItensVenda(itensPedidos: Array<{ itens?: Array<{ cancelado?: boolean; quantidade?: number }> }>) {
  let n = 0
  for (const ped of itensPedidos) {
    for (const item of ped.itens ?? []) {
      if (item.cancelado) continue
      n += item.quantidade ?? 1
    }
  }
  return n
}

export const LABEL_STATUS_PEDIDO: Record<StatusPedidoApi, string> = {
  RECEBIDO: 'Recebido',
  PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  EM_EXPEDICAO: 'Expedição',
  AGUARDANDO_RETIRADA: 'Aguardando retirada',
  SAIU: 'Saiu',
  ENTREGUE: 'Entregue',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

export function formatarReais(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

/** Converte texto "12,90" ou "12.90" em centavos. */
export function parseReaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\s/g, '').replace('R$', '')
  if (!limpo) return null
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo
  const n = Number(normalizado)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100)
}

export function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function tituloVenda(tipo: TipoVendaApi, mesaNumero?: number | null) {
  if (tipo === 'MESA' && mesaNumero != null) return `Mesa ${mesaNumero}`
  return LABEL_TIPO[tipo]
}
