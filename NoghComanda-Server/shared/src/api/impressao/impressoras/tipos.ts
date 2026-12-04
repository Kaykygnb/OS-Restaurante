export type TipoConexaoApi = 'REDE' | 'SISTEMA'
export type StatusImpressoraApi =
  | 'DESCONHECIDO'
  | 'ONLINE'
  | 'ERRO'
  | 'INATIVA'
export type LarguraPapelMm = 58 | 80

export type ImpressoraApi = {
  id: number
  nome: string
  tipoConexao: TipoConexaoApi
  ip: string | null
  porta: number
  nomeSistema: string | null
  larguraPapelMm: number
  colunas: number
  temGuilhotina: boolean
  temGaveta: boolean
  status: boolean
  ultimoStatus: StatusImpressoraApi
  ultimoErro: string | null
  testadoEm: string | null
  categoriaIds: number[]
  createdAt: string
  updatedAt: string
}

export type CriarImpressoraBody = {
  nome: string
  tipoConexao: TipoConexaoApi
  ip?: string | null
  porta?: number
  nomeSistema?: string | null
  larguraPapelMm: LarguraPapelMm
  temGuilhotina?: boolean
  temGaveta?: boolean
}

export type AtualizarImpressoraBody = Partial<CriarImpressoraBody> & {
  status?: boolean
  colunas?: number
}

export type TesteImpressoraResposta = {
  ok: boolean
  mensagem: string
  impressora: ImpressoraApi
}

/** Item devolvido por GET /impressoras/sistema (spooler do SO). */
export type ImpressoraSistemaApi = {
  nome: string
  porta: string
  padrao: boolean
  status: string
}

export type ListarSistemaResposta = {
  impressoras: ImpressoraSistemaApi[]
  plataforma: string
  aviso: string | null
}
