/** Espelha `mesa` no Gerently (+ ocupação calculada). */

export type OcupacaoMesaApi = 'LIVRE' | 'OCUPADA'

export type MesaApi = {
  id: number
  numero: number
  /** Alias amigável (mesmo que `nome` no banco). */
  nome: string | null
  alias: string | null
  status: boolean
  ordem: number
  ocupacao: OcupacaoMesaApi
  vendaId: number | null
  vendaCodigo: string | null
  createdAt: string
  updatedAt: string
}

export type CriarMesaBody = {
  numero: number
  alias?: string | null
  nome?: string | null
  ordem?: number
}

export type AtualizarMesaBody = {
  numero?: number
  alias?: string | null
  nome?: string | null
  ordem?: number
  status?: boolean
}
