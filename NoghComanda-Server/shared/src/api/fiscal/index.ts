import { api } from '../http'
import type { AtualizarFiscalBody, ConfigFiscalApi } from './tipos'

export type {
  AmbienteFiscal,
  AtualizarFiscalBody,
  CertificadoMetaApi,
  ConfigFiscalApi,
  RegimeTributario,
} from './tipos'

export function buscarFiscal() {
  return api<ConfigFiscalApi>('/fiscal')
}

export function atualizarFiscal(body: AtualizarFiscalBody) {
  return api<ConfigFiscalApi>('/fiscal', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
