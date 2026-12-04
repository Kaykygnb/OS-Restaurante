export type TamanhoExtraApi = {
  id: number
  nome: string
  precoCentavos: number
  custoMedioCentavos: number | null
  codigo: string
  codigoBarras: string | null
  status: boolean
  extraId: number
  createdAt: string
  updatedAt: string
}

export type ExtraApi = {
  id: number
  nome: string
  descricao: string | null
  imageUrl: string | null
  status: boolean
  ordem: number
  minEscolhas: number
  maxEscolhas: number
  grupoExtraId: number
  tamanhos: TamanhoExtraApi[]
  createdAt: string
  updatedAt: string
}

export type CriarTamanhoExtraBody = {
  nome: string
  precoCentavos: number
  codigo?: string
  codigoBarras?: string | null
  custoMedioCentavos?: number | null
}

export type CriarExtraBody = {
  grupoExtraId: number | string
  nome: string
  descricao?: string | null
  imageUrl?: string | null
  minEscolhas?: number
  maxEscolhas?: number
  ordem?: number
  tamanhos: CriarTamanhoExtraBody[]
}

export type AtualizarExtraBody = {
  nome?: string
  descricao?: string | null
  imageUrl?: string | null
  status?: boolean
  ordem?: number
  minEscolhas?: number
  maxEscolhas?: number
  grupoExtraId?: number | string
}

export type AtualizarTamanhoExtraBody = {
  nome?: string
  precoCentavos?: number
  codigoBarras?: string | null
  custoMedioCentavos?: number | null
  status?: boolean
}
