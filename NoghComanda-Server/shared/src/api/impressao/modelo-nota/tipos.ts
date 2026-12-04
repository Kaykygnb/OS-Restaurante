export type ModeloNotaApi = {
  id: number
  mostrarLogo: boolean
  mostrarCnpj: boolean
  mostrarEndereco: boolean
  mostrarTelefone: boolean
  cabecalhoExtra: string | null
  rodape: string | null
  mensagemAgradecimento: string | null
  mostrarTaxaServico: boolean
  mostrarTaxaEntrega: boolean
  createdAt: string
  updatedAt: string
}

export type AtualizarModeloNotaBody = {
  mostrarLogo?: boolean
  mostrarCnpj?: boolean
  mostrarEndereco?: boolean
  mostrarTelefone?: boolean
  cabecalhoExtra?: string | null
  rodape?: string | null
  mensagemAgradecimento?: string | null
  mostrarTaxaServico?: boolean
  mostrarTaxaEntrega?: boolean
}
