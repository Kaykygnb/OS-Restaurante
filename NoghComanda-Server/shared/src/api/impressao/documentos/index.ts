/**
 * Cliente HTTP de config por tipo de documento.
 * Backend: `/api/documentos-impressao`
 */

import { api } from '../../http'
import type {
  AtualizarDocumentoBody,
  DocumentoImpressaoApi,
  TipoDocumentoApi,
} from './tipos'

export type {
  AtualizarDocumentoBody,
  DocumentoImpressaoApi,
  DocumentoImpressoraResumo,
  ModoDocumentoApi,
  TipoDocumentoApi,
} from './tipos'

export function listarDocumentosImpressao() {
  return api<DocumentoImpressaoApi[]>('/documentos-impressao')
}

export function atualizarDocumentoImpressao(
  tipo: TipoDocumentoApi | string,
  body: AtualizarDocumentoBody,
) {
  return api<DocumentoImpressaoApi>(
    `/documentos-impressao/${encodeURIComponent(tipo)}`,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    },
  )
}
