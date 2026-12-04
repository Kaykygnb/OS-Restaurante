/**
 * Cliente HTTP de caixas e sessões.
 * Backend: `/api/caixas`, `/api/caixa-sessoes`
 */

import { api } from '../http'

export type CaixaSessaoResumoAberta = {
  id: number
  abertoEm: string
  fundoAberturaCentavos: number
  abertoPorUsuarioId: number
  abertoPorNome: string | null
}

export type CaixaApi = {
  id: number
  nome: string
  status: boolean
  ordem: number
  sessaoAberta: CaixaSessaoResumoAberta | null
  createdAt: string
  updatedAt: string
}

export type CaixaMovimentoApi = {
  id: number
  sessaoId: number
  tipo: 'SANGRIA' | 'SUPRIMENTO' | 'DESPESA'
  valorCentavos: number
  motivo: string | null
  usuarioId: number
  usuarioNome: string | null
  criadoEm: string
}

export type FormaParaContar = {
  rotulo: string
  nome: string
  formaPagamentoId: number | null
}

export type CaixaResumoApi = {
  fundoAberturaCentavos: number
  qtdPagamentos: number
  qtdEstornos: number
  totalVendasCentavos: number
  sangriasCentavos: number
  suprimentosCentavos: number
  despesasCentavos: number
  movimentos: CaixaMovimentoApi[]
  dinheiroSistemaCentavos?: number
  formasParaContar?: FormaParaContar[]
  porForma?: Array<{
    formaPagamentoId: number
    codigo: string
    nome: string
    totalCentavos: number
    qtd: number
  }>
}

export type CaixaConferenciaApi = {
  id: number
  rotulo: string
  formaPagamentoId: number | null
  formaPagamentoNome: string | null
  formaPagamentoCodigo: string | null
  valorInformadoCentavos: number
  valorSistemaCentavos: number
  diferencaCentavos: number
}

export type CaixaSessaoApi = {
  id: number
  status: 'ABERTO' | 'FECHADO'
  caixaId: number
  caixaNome: string | null
  abertoPorUsuarioId: number
  abertoPorNome: string | null
  abertoEm: string
  fundoAberturaCentavos: number
  observacaoAbertura: string | null
  fechadoPorUsuarioId: number | null
  fechadoPorNome: string | null
  fechadoEm: string | null
  observacaoFechamento: string | null
  resumo: CaixaResumoApi
  conferencia?: CaixaConferenciaApi[]
}

export type ListarSessoesParams = {
  status?: 'ABERTO' | 'FECHADO'
  caixaId?: number | string
  usuarioId?: number | string
  limite?: number
}

export function listarCaixas(todas = false) {
  return api<CaixaApi[]>(`/caixas${todas ? '?todas=1' : ''}`)
}

export function criarCaixa(body: { nome: string; ordem?: number }) {
  return api<CaixaApi>('/caixas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function abrirCaixa(
  caixaId: number | string,
  body: {
    usuarioId: number | string
    fundoAberturaCentavos: number
    observacao?: string | null
  },
) {
  return api<CaixaSessaoApi>(`/caixas/${caixaId}/abrir`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listarSessoes(params: ListarSessoesParams = {}) {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  if (params.caixaId != null) q.set('caixaId', String(params.caixaId))
  if (params.usuarioId != null) q.set('usuarioId', String(params.usuarioId))
  if (params.limite != null) q.set('limite', String(params.limite))
  const qs = q.toString()
  return api<CaixaSessaoApi[]>(`/caixa-sessoes${qs ? `?${qs}` : ''}`)
}

export function buscarSessao(id: number | string, opts: { cego?: boolean } = {}) {
  const q = opts.cego ? '?cego=1' : ''
  return api<CaixaSessaoApi>(`/caixa-sessoes/${id}${q}`)
}

/** Turno aberto do operador (404 se não houver). */
export function buscarTurnoUsuario(usuarioId: number | string) {
  return api<CaixaSessaoApi>(`/caixa-sessoes/turno/${usuarioId}`)
}

export function registrarMovimento(
  sessaoId: number | string,
  body: {
    tipo: 'SANGRIA' | 'SUPRIMENTO' | 'DESPESA'
    valorCentavos: number
    motivo?: string | null
    usuarioId: number | string
  },
) {
  return api<CaixaSessaoApi>(`/caixa-sessoes/${sessaoId}/movimentos`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fecharSessao(
  sessaoId: number | string,
  body: {
    usuarioId: number | string
    observacao?: string | null
    contagens: Array<{
      rotulo?: string
      formaPagamentoId?: number | null
      valorInformadoCentavos: number
    }>
  },
) {
  return api<CaixaSessaoApi>(`/caixa-sessoes/${sessaoId}/fechar`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}