/**
 * Cliente HTTP de grupos ADICIONAL | COMPLEMENTO.
 * Backend: `/api/grupos-extras`
 */

export type {
  AtualizarGrupoExtraBody,
  CriarGrupoExtraBody,
  GrupoExtraApi,
  TipoGrupoExtraApi,
} from './tipos'

export { listarGruposExtras } from './listar'
export { criarGrupoExtra } from './criar'
export { atualizarGrupoExtra } from './atualizar'
export { removerGrupoExtra } from './remover'
