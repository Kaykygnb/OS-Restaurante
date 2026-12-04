export type ContaApi = {
  id: number
  email: string
  nome: string | null
  status: boolean
  createdAt: string
  updatedAt: string
  /** Token HMAC da API (obrigatório após login). */
  token?: string
  papel?: 'conta'
}

export type LoginContaBody = {
  email: string
  senha: string
}
