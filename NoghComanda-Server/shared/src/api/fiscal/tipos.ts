export type RegimeTributario = 1 | 2 | 3 | 4
export type AmbienteFiscal = 'homologacao' | 'producao'

export type CertificadoMetaApi = {
  temArquivo: boolean
  nomeArquivo: string | null
  validade: string | null
  cnpj: string | null
  enviadoEm: string | null
  venceEm30Dias: boolean
}

export type ConfigFiscalApi = {
  id: number
  cnpj: string | null
  razaoSocial: string | null
  nomeFantasia: string | null
  inscricaoEstadual: string | null
  regimeTributario: RegimeTributario
  cep: string | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  municipio: string | null
  municipioIbge: string | null
  uf: string | null
  telefone: string | null
  email: string | null
  certificado: CertificadoMetaApi
  habilitaNfce: boolean
  ambiente: AmbienteFiscal
  cscHomologacao: string | null
  idTokenHomologacao: string | null
  cscProducao: string | null
  idTokenProducao: string | null
  temCscHomologacao: boolean
  temIdTokenHomologacao: boolean
  temCscProducao: boolean
  temIdTokenProducao: boolean
  serieHomologacao: number
  proximoNumeroHomologacao: number | null
  serieProducao: number
  proximoNumeroProducao: number | null
  habilitaContingenciaOffline: boolean
  discriminaImpostos: boolean
  pisCofinsCstPadrao: string
  ncmPadrao: string | null
  cfopPadrao: string
  csosnPadrao: string
  origemPadrao: string
  unidadePadrao: string
  bebidasComSt: boolean
  cnpjIntermediador: string | null
  idIntermediador: string | null
  /** Campos ainda faltando para poder emitir NFC-e no ambiente atual. */
  faltandoParaNfce: string[]
  prontoParaNfce: boolean
  createdAt: string
  updatedAt: string
}

export type AtualizarFiscalBody = Partial<{
  cnpj: string | null
  razaoSocial: string | null
  nomeFantasia: string | null
  inscricaoEstadual: string | null
  regimeTributario: RegimeTributario
  cep: string | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  municipio: string | null
  municipioIbge: string | null
  uf: string | null
  telefone: string | null
  email: string | null
  habilitaNfce: boolean
  ambiente: AmbienteFiscal
  cscHomologacao: string | null
  idTokenHomologacao: string | null
  cscProducao: string | null
  idTokenProducao: string | null
  serieHomologacao: number
  proximoNumeroHomologacao: number | null
  serieProducao: number
  proximoNumeroProducao: number | null
  habilitaContingenciaOffline: boolean
  discriminaImpostos: boolean
  pisCofinsCstPadrao: string
  ncmPadrao: string | null
  cfopPadrao: string
  csosnPadrao: string
  origemPadrao: string
  unidadePadrao: string
  bebidasComSt: boolean
  cnpjIntermediador: string | null
  idIntermediador: string | null
  certificadoNomeArquivo: string | null
  certificadoValidade: string | null
  certificadoCnpj: string | null
  marcarCertificadoEnviado: boolean
  removerCertificado: boolean
}>
