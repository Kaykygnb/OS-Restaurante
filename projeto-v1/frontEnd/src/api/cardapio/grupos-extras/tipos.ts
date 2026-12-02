import type { ExtraApi } from '../extras/tipos'

export type TipoGrupoExtraApi = 'ADICIONAL' | 'COMPLEMENTO'

export type GrupoExtraApi = {
  id: number
  nome: string
  tipo: TipoGrupoExtraApi
  ordem: number
  status: boolean
  minEscolhas: number
  maxEscolhas: number
  categoriaIds: number[]
  exclusoesProdutoIds: number[]
  extras: ExtraApi[]
  createdAt: string
  updatedAt: string
}

export type CriarGrupoExtraBody = {
  nome: string
  tipo: TipoGrupoExtraApi
  categoriaIds: Array<number | string>
  exclusoesProdutoIds?: Array<number | string>
  minEscolhas?: number
  maxEscolhas?: number
  ordem?: number
}

export type AtualizarGrupoExtraBody = {
  nome?: string
  tipo?: TipoGrupoExtraApi
  status?: boolean
  ordem?: number
  minEscolhas?: number
  maxEscolhas?: number
  categoriaIds?: Array<number | string>
  exclusoesProdutoIds?: Array<number | string>
}
