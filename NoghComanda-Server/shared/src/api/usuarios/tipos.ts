export type UsuarioApi = {
  id: number
  nome: string
  login: string
  /** Preset `/avatars/01-masc-curto.png` … ou null */
  imageUrl: string | null
  status: boolean
  /** Chaves ativas, ex.: ["app.vendas","caixa.abrir"] */
  permissoes: string[]
  createdAt: string
  updatedAt: string
  /** Token HMAC da API (obrigatório após login). */
  token?: string
  papel?: 'usuario'
}

export type CriarUsuarioBody = {
  nome: string
  login: string
  /** Exatamente 4 dígitos */
  senha: string
  imageUrl?: string | null
  permissoes?: string[]
}

export type AtualizarUsuarioBody = {
  nome?: string
  login?: string
  senha?: string
  imageUrl?: string | null
  status?: boolean
  permissoes?: string[]
}

export type AvatarUsuarioPreset = {
  imageUrl: string
  sexo: 'feminino' | 'masculino'
  label: string
}

export type AvataresUsuarioResposta = {
  ladoPx: number
  proporcao: string
  avatares: AvatarUsuarioPreset[]
}

export type PermissaoItemApi = {
  chave: string
  label: string
  /** Se definido, esta permissão controla um item do menu do Client */
  menu?: string
  descricao?: string
}

export type PermissaoGrupoApi = {
  id: string
  titulo: string
  itens: PermissaoItemApi[]
}

export type PermissaoPresetApi = {
  id: string
  label: string
  descricao: string
  chaves: string[]
}

export type CatalogoPermissoesApi = {
  grupos: PermissaoGrupoApi[]
  chaves: string[]
  presets: PermissaoPresetApi[]
}
