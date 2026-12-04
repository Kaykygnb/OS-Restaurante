import { API_BASE } from '../config'
import { api } from '../http'

export type ItemEstoqueApi = {
  id: number
  nome: string
  tipo: 'REVENDA' | 'INSUMO' | 'PREPARO'
  unidadeBase: 'G' | 'ML' | 'UN'
  estoqueMinimo: number
  ativo: boolean
  categoria?: string | null
  ean?: string | null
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

export type PainelEstoqueApi = {
  abaixoMinimo: number
  saldoNegativo: number
  valorParadoCentavos: number
  perdasSemanaCentavos: number
  perdasPendentes: number
  semCusto: number
}

export type FichaItemApi = {
  itemEstoqueId: number
  quantidade: number
  fatorPerdaPct?: number
  itemEstoque?: ItemEstoqueApi
}

export type FichaApi = {
  id: number
  versao: number
  ativa: boolean
  tamanhoId?: number | null
  tamanhoExtraId?: number | null
  preparoItemId?: number | null
  itens: FichaItemApi[]
}

export function painelEstoque() {
  return api<PainelEstoqueApi>('/estoque/painel')
}

export function listarItensEstoque(params?: {
  tipo?: string
  busca?: string
  ativo?: string
}) {
  const q = new URLSearchParams()
  if (params?.tipo) q.set('tipo', params.tipo)
  if (params?.busca) q.set('busca', params.busca)
  if (params?.ativo != null) q.set('ativo', params.ativo)
  const s = q.toString()
  return api<ItemEstoqueApi[]>(`/estoque/itens${s ? `?${s}` : ''}`)
}

export function criarItemEstoque(body: Record<string, unknown>) {
  return api<{ item: ItemEstoqueApi; avisoSemCusto?: boolean }>(
    '/estoque/itens',
    { method: 'POST', body: JSON.stringify(body) },
  )
}

export function atualizarItemEstoque(
  id: number,
  body: Record<string, unknown>,
) {
  return api<ItemEstoqueApi>(`/estoque/itens/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function criarConversaoItem(
  itemId: number,
  body: { nome: string; fator: number },
) {
  return api(`/estoque/itens/${itemId}/conversoes`, {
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
  return api<{
    pendente?: boolean
    mensagem?: string
    valorCentavos?: number
  }>('/estoque/perdas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listarAlertasEstoque() {
  return api<EstoqueAlertaApi[]>('/estoque/alertas')
}

export function comprasSugeridas() {
  return api<
    Array<
      ItemEstoqueApi & {
        faltaMilesimos: number
        sugeridoCompra: number
        unidadeCompra: string
      }
    >
  >('/estoque/compras-sugeridas')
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
  return api<FichaApi>('/estoque/fichas', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function listarFichasApi(params: {
  tamanhoId?: number
  tamanhoExtraId?: number
  preparoItemId?: number
  ativas?: boolean
}) {
  const q = new URLSearchParams()
  if (params.tamanhoId) q.set('tamanhoId', String(params.tamanhoId))
  if (params.tamanhoExtraId)
    q.set('tamanhoExtraId', String(params.tamanhoExtraId))
  if (params.preparoItemId)
    q.set('preparoItemId', String(params.preparoItemId))
  if (params.ativas) q.set('ativas', '1')
  return api<FichaApi[]>(`/estoque/fichas?${q}`)
}

export function controlarRevendaApi(body: {
  tamanhoId: number
  itemEstoqueId?: number
  nome?: string
  substituir?: boolean
  /** Unidades do estoque baixadas por venda deste tamanho. */
  quantidadeUnidades?: number
}) {
  return api<{
    ok: boolean
    mensagem?: string
    itemCriado?: boolean
    jaExistia?: boolean
    itemEstoqueId?: number
  }>('/estoque/controlar-revenda', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export type NfeSugestaoApi = {
  id: number
  nome: string
  tipo: string
  unidadeBase: string
  saldoAtual: number
  custoMedioAtual: number
  ean?: string | null
  score: number
}

export type NfeLinhaApi = {
  cProd: string
  xProd: string
  qCom: number
  uCom?: string
  cEAN?: string | null
  vProdCentavos: number
  custoUnitCentavos: number
  custoTotalCentavos: number
  ajusteCentavos?: number
  fatorConversao: number
  qtdMilesimos: number
  itemId: number | null
  itemNome: string | null
  vinculado: boolean
  sugerido?: boolean
  sugestoes?: NfeSugestaoApi[]
}

export type NfeImportResultApi = {
  nota: { id: number; chave: string; status: string; caminhoXml?: string | null }
  fornecedor: { id: number; cnpj: string; razaoSocial: string } | null
  linhas: NfeLinhaApi[]
  parsed: {
    chave: string
    emitente: { cnpj: string; razaoSocial: string }
    vNFCentavos?: number
    vFreteCentavos?: number
    vDescCentavos?: number
  }
}

export function statusEstoqueTamanhoApi(tamanhoId: number) {
  return api<{
    temFicha: boolean
    estoqueOk: boolean
    modo: string
    itemEstoque: (ItemEstoqueApi & { saldoLabel?: string }) | null
    produtoNome: string
    mensagem?: string
  }>(`/estoque/tamanhos/${tamanhoId}/status`)
}

export function usosItemEstoqueApi(id: number) {
  return api<{
    item: ItemEstoqueApi
    usos: Array<{
      tipo: string
      produtoNome?: string
      categoriaNome?: string
      tamanhoNome?: string
      extraNome?: string
    }>
  }>(`/estoque/itens/${id}/usos`)
}

export function importarNfeXml(xml: string) {
  return api<NfeImportResultApi>('/estoque/nfe/importar', {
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
    ean?: string | null
  }>,
) {
  return api(`/estoque/nfe/${id}/confirmar`, {
    method: 'POST',
    body: JSON.stringify({ vinculos }),
  })
}

/** Baixa o XML gravado na importação (com auth). */
export async function baixarXmlNfeApi(id: number, nomeArquivo?: string) {
  const token = (() => {
    try {
      for (const key of [
        'gerently-painel-conta',
        'nogh-sessao-operador',
      ] as const) {
        const raw = localStorage.getItem(key)
        if (!raw) continue
        const o = JSON.parse(raw) as { token?: string }
        if (o?.token) return o.token
      }
    } catch {
      /* ignore */
    }
    return null
  })()
  const res = await fetch(`${API_BASE}/estoque/nfe/${id}/xml`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    const msg = await res.text().catch(() => '')
    throw new Error(msg || 'Não foi possível baixar o XML')
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo || `nfe-${id}.xml`
  a.click()
  URL.revokeObjectURL(url)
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
