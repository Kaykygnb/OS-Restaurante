import { api } from '../http'

export type IpLocalApi = {
  endereco: string
  interface: string
  cidr: string | null
}

export type ClienteConexaoApi = {
  endereco: string
  interface: string
  api: string
  admin: string
  /** Front usuário com ?api= — abrir no celular / Client */
  cliente: string
}

export type StatusConexoesApi = {
  porta: number
  host: string
  hostname: string
  ips: IpLocalApi[]
  urls: string[]
  clientes: ClienteConexaoApi[]
  clienteSugerido: ClienteConexaoApi | null
  apiBaseSugerida: string
}

export function buscarConexoes() {
  return api<StatusConexoesApi>('/conexoes')
}

export function alterarPortaConexao(porta: number) {
  return api<StatusConexoesApi>('/conexoes', {
    method: 'PUT',
    body: JSON.stringify({ porta }),
  })
}
