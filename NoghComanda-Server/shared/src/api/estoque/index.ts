import { api } from '../http'

export type ItemEstoqueApi = {
  id: number
  nome: string
  tipo: 'REVENDA' | 'INSUMO' | 'PREPARO'
  unidadeBase: 'G' | 'ML' | 'UN'
  estoqueMinimo: number
  ativo: boolean
  saldoAtual: number
  custoMedioAtual: number
  conversoes?: Array<{ id: number; nome: string; fator: number }>
}

export type EstoqueAlertaApi = {
  id: number
  tipo: string
  mensagem: string
  lido: boolean
  criadoEm: string
  item?: { id: number; nome: string }
}

export function listarItensEstoque(params?: {
  tipo?: string
  busca?: string
}) {
  const q = new URLSearchParams()
  if (params?.tipo) q.set('tipo', params.tipo)
  if (params?.busca) q.set('busca', params.busca)
  const s = q.toString()
  return api<ItemEstoqueApi[]>(`/estoque/itens${s ? `?${s}` : ''}`)
}

export function criarItemEstoque(body: {
  nome: string
  tipo: string
  unidadeBase: string
  estoqueMinimo?: number
  custoMedioAtual?: number
}) {
  return api<ItemEstoqueApi>('/estoque/itens', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function entradaManual(body: {
  itemId: number
  quantidadeUnidades: number
  custoUnitCentavos: number
  fatorConversao?: number
  motivo?: string
}) {
  return api('/estoque/entradas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function registrarPerdaApi(body: {
  itemId: number
  quantidadeMilesimos: number
  motivo: string
}) {
  return api('/estoque/perdas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listarAlertasEstoque() {
  return api<EstoqueAlertaApi[]>('/estoque/alertas')
}

export function comprasSugeridas() {
  return api<ItemEstoqueApi[]>('/estoque/compras-sugeridas')
}

export function salvarFichaApi(body: {
  tamanhoId?: number
  tamanhoExtraId?: number
  preparoItemId?: number
  itens: Array<{
    itemEstoqueId: number
    quantidade: number
    fatorPerdaPct?: number
  }>
}) {
  return api('/estoque/fichas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function importarNfeXml(xml: string) {
  return api('/estoque/nfe/importar', {
    method: 'POST',
    body: JSON.stringify({ xml }),
  })
}

export function confirmarNfeApi(
  id: number,
  vinculos: Array<{
    cProd: string
    itemId: number
    fatorConversao: number
  }>,
) {
  return api(`/estoque/nfe/${id}/confirmar`, {
    method: 'POST',
    body: JSON.stringify({ vinculos }),
  })
}

export function abrirInventarioApi(itemIds?: number[]) {
  return api('/estoque/inventarios', {
    method: 'POST',
    body: JSON.stringify({ itemIds }),
  })
}

export function fecharInventarioApi(id: number) {
  return api(`/estoque/inventarios/${id}/fechar`, { method: 'POST' })
}
