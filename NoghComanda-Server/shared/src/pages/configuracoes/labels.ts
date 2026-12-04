import type { ModoDocumentoApi, TipoDocumentoApi } from '../../api/impressao/documentos'
import type {
  StatusImpressoraApi,
  TipoConexaoApi,
} from '../../api/impressao/impressoras'

export const LABEL_TIPO_DOCUMENTO: Record<TipoDocumentoApi, string> = {
  PRODUCAO: 'Produção',
  PEDIDO_MESA: 'Pedido mesa',
  PEDIDO_BALCAO: 'Pedido balcão',
  PEDIDO_ENTREGA: 'Pedido entrega',
  PEDIDO_RETIRADA: 'Pedido retirada',
  PRE_CONTA: 'Pré-conta',
  COMPROVANTE: 'Comprovante',
  EXPEDICAO: 'Expedição',
  CANCELAMENTO: 'Cancelamento',
  RELATORIO_CAIXA: 'Relatório de caixa',
}

export const LABEL_MODO_DOCUMENTO: Record<ModoDocumentoApi, string> = {
  AUTOMATICO: 'Automático',
  MANUAL: 'Manual',
  NUNCA: 'Nunca',
}

export const LABEL_CONEXAO: Record<TipoConexaoApi, string> = {
  REDE: 'Rede (IP)',
  SISTEMA: 'Sistema',
}

export const LABEL_STATUS_IMP: Record<StatusImpressoraApi, string> = {
  DESCONHECIDO: 'Não testada',
  ONLINE: 'Online',
  ERRO: 'Erro',
  INATIVA: 'Inativa',
}

export function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof Error && err.message) return err.message
  return fallback
}
