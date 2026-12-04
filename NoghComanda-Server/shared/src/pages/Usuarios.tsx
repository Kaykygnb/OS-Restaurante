import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../api/http'
import {
  AVATAR_LADO_PX,
  atualizarUsuario,
  criarUsuario,
  listarAvataresUsuario,
  listarCatalogoPermissoes,
  listarUsuarios,
  removerUsuario,
  type AvatarUsuarioPreset,
  type CatalogoPermissoesApi,
  type UsuarioApi,
} from '../api/usuarios'
import AvatarUsuario from '../componentes/AvatarUsuario'
import './Usuarios.css'

type FormUsr = {
  nome: string
  login: string
  senha: string
  imageUrl: string | null
  permissoes: string[]
}

const FORM_VAZIO: FormUsr = {
  nome: '',
  login: '',
  senha: '',
  imageUrl: null,
  permissoes: [],
}

export type UsuariosCaps = {
  criar?: boolean
  editar?: boolean
  excluir?: boolean
  trocarSenha?: boolean
  /** Sem caps = painel admin (tudo liberado) */
  restringir?: boolean
}

type Props = {
  caps?: UsuariosCaps
}

function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export default function Usuarios({ caps }: Props) {
  const restringir = Boolean(caps?.restringir)
  const podeCriar = !restringir || Boolean(caps?.criar)
  const podeEditar = !restringir || Boolean(caps?.editar)
  const podeExcluir = !restringir || Boolean(caps?.excluir)
  const podeTrocarSenha = !restringir || Boolean(caps?.trocarSenha) || podeEditar

  const [lista, setLista] = useState<UsuarioApi[]>([])
  const [presets, setPresets] = useState<AvatarUsuarioPreset[]>([])
  const [catalogo, setCatalogo] = useState<CatalogoPermissoesApi | null>(null)
  const [ladoPx, setLadoPx] = useState(AVATAR_LADO_PX)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [modal, setModal] = useState<'criar' | 'editar' | null>(null)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<FormUsr>(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)

  const presetsFemininos = presets.filter((a) => a.sexo === 'feminino')
  const presetsMasculinos = presets.filter((a) => a.sexo === 'masculino')
  const presetOperador =
    catalogo?.presets.find((p) => p.id === 'operador')?.chaves ?? []

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      const [users, av, perm] = await Promise.all([
        listarUsuarios(true),
        listarAvataresUsuario(),
        listarCatalogoPermissoes(),
      ])
      setLista(users)
      setPresets(av.avatares)
      setLadoPx(av.ladoPx || AVATAR_LADO_PX)
      setCatalogo(perm)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar usuários.'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  function abrirCriar() {
    if (!podeCriar) return
    const chaves =
      catalogo?.presets.find((p) => p.id === 'operador')?.chaves ??
      presetOperador
    setForm({
      ...FORM_VAZIO,
      imageUrl: presets[0]?.imageUrl ?? null,
      permissoes: [...chaves],
    })
    setEditId(null)
    setModal('criar')
    setOk('')
    setErro('')
  }

  function abrirEditar(u: UsuarioApi) {
    if (!podeEditar) return
    setForm({
      nome: u.nome,
      login: u.login,
      senha: '',
      imageUrl: u.imageUrl,
      permissoes: [...(u.permissoes ?? [])],
    })
    setEditId(u.id)
    setModal('editar')
    setOk('')
    setErro('')
  }

  function aplicarPreset(id: string) {
    const p = catalogo?.presets.find((x) => x.id === id)
    if (!p) return
    setForm((f) => ({ ...f, permissoes: [...p.chaves] }))
  }

  function togglePerm(chave: string) {
    setForm((f) => {
      const tem = f.permissoes.includes(chave)
      return {
        ...f,
        permissoes: tem
          ? f.permissoes.filter((c) => c !== chave)
          : [...f.permissoes, chave],
      }
    })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (salvando) return
    setSalvando(true)
    setErro('')
    setOk('')
    try {
      if (modal === 'criar') {
        if (!podeCriar) throw new Error('Sem permissão para criar.')
        const criado = await criarUsuario({
          nome: form.nome.trim(),
          login: form.login.trim(),
          senha: form.senha,
          imageUrl: form.imageUrl,
          permissoes: form.permissoes,
        })
        setLista((atual) => [criado, ...atual])
        setOk(`Usuário @${criado.login} criado.`)
      } else if (editId != null) {
        if (!podeEditar) throw new Error('Sem permissão para editar.')
        const body: Parameters<typeof atualizarUsuario>[1] = {
          nome: form.nome.trim(),
          login: form.login.trim(),
          imageUrl: form.imageUrl,
          permissoes: form.permissoes,
        }
        if (form.senha) {
          if (!podeTrocarSenha) {
            throw new Error('Sem permissão para trocar senha.')
          }
          body.senha = form.senha
        }
        const atualizado = await atualizarUsuario(editId, body)
        setLista((atual) =>
          atual.map((x) => (x.id === atualizado.id ? atualizado : x)),
        )
        setOk(`Usuário @${atualizado.login} atualizado.`)
      }
      setModal(null)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar.'))
    } finally {
      setSalvando(false)
    }
  }

  async function toggleStatus(u: UsuarioApi) {
    if (!podeExcluir) return
    setErro('')
    setOk('')
    try {
      if (u.status) {
        const atualizado = await removerUsuario(u.id)
        setLista((atual) =>
          atual.map((x) => (x.id === atualizado.id ? atualizado : x)),
        )
        setOk(`${u.login} desativado.`)
      } else {
        const atualizado = await atualizarUsuario(u.id, { status: true })
        setLista((atual) =>
          atual.map((x) => (x.id === atualizado.id ? atualizado : x)),
        )
        setOk(`${u.login} reativado.`)
      }
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível alterar o status.'))
    }
  }

  return (
    <div className="usr-page">
      <header className="usr-topo">
        <div>
          <h1>Usuários</h1>
          <p>
            Cadastro, foto e <strong>permissões</strong> do operador ({ladoPx}×
            {ladoPx} px). As permissões ficam no formulário de criar/editar.
          </p>
        </div>
        {podeCriar ? (
          <button type="button" className="usr-btn pri" onClick={abrirCriar}>
            Novo usuário
          </button>
        ) : null}
      </header>

      {erro ? (
        <p className="usr-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? <p className="usr-banner ok">{ok}</p> : null}

      {carregando ? (
        <div className="usr-vazio">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="usr-vazio">
          <p>Nenhum usuário cadastrado.</p>
          {podeCriar ? (
            <button type="button" className="usr-btn pri" onClick={abrirCriar}>
              Cadastrar o primeiro
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="usr-lista">
          {lista.map((u) => (
            <li
              key={u.id}
              className={`usr-card${!u.status ? ' pausado' : ''}`}
            >
              <div className="usr-card-esq">
                <AvatarUsuario
                  imageUrl={u.imageUrl}
                  nome={u.nome}
                  tamanho={56}
                />
                <div className="usr-info">
                  <strong>{u.nome}</strong>
                  <p className="usr-meta">
                    @{u.login}
                    {!u.status ? ' · inativo' : ''}
                    {' · '}
                    {(u.permissoes ?? []).length} permissão(ões)
                  </p>
                </div>
              </div>
              <div className="usr-acoes">
                {podeEditar ? (
                  <button
                    type="button"
                    className="usr-btn"
                    onClick={() => abrirEditar(u)}
                  >
                    Editar
                  </button>
                ) : null}
                {podeExcluir ? (
                  <button
                    type="button"
                    className={`usr-btn${u.status ? ' perigo' : ''}`}
                    onClick={() => void toggleStatus(u)}
                  >
                    {u.status ? 'Desativar' : 'Reativar'}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {modal ? (
        <div
          className="usr-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setModal(null)}
        >
          <form
            className="usr-modal usr-modal-largo"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void salvar(e)}
          >
            <h2>{modal === 'criar' ? 'Novo usuário' : 'Editar usuário'}</h2>

            <label className="usr-fld">
              <span>Nome</span>
              <input
                value={form.nome}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nome: e.target.value }))
                }
                required
                minLength={2}
                autoFocus
              />
            </label>

            <label className="usr-fld">
              <span>Nome de usuário</span>
              <input
                value={form.login}
                onChange={(e) =>
                  setForm((f) => ({ ...f, login: e.target.value }))
                }
                required
                minLength={2}
                autoComplete="off"
              />
            </label>

            {modal === 'criar' || podeTrocarSenha ? (
              <label className="usr-fld">
                <span>
                  Senha (4 dígitos)
                  {modal === 'editar' ? ' — vazio mantém' : ''}
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={form.senha}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      senha: e.target.value.replace(/\D/g, '').slice(0, 4),
                    }))
                  }
                  required={modal === 'criar'}
                  autoComplete="new-password"
                />
              </label>
            ) : null}

            <div className="usr-perm">
              <div className="usr-perm-cab">
                <strong>Permissões</strong>
                <span>
                  Controlam o menu e as ações no Nogh Comanda Client. Use um
                  preset ou marque item a item.
                </span>
              </div>
              {catalogo ? (
                <>
                  <div className="usr-perm-presets">
                    {catalogo.presets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="usr-btn"
                        title={p.descricao}
                        onClick={() => aplicarPreset(p.id)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="usr-perm-grupos">
                    {catalogo.grupos.map((g) => (
                      <fieldset key={g.id} className="usr-perm-grupo">
                        <legend>{g.titulo}</legend>
                        <div className="usr-perm-lista">
                          {g.itens.map((item) => {
                            const checked = form.permissoes.includes(item.chave)
                            return (
                              <label key={item.chave} className="usr-perm-item">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePerm(item.chave)}
                                />
                                <span className="usr-perm-texto">
                                  <span className="usr-perm-label">
                                    {item.label}
                                    {item.menu ? (
                                      <em className="usr-perm-menu">
                                        Menu: {item.menu}
                                      </em>
                                    ) : null}
                                  </span>
                                  {item.descricao ? (
                                    <small>{item.descricao}</small>
                                  ) : null}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </>
              ) : (
                <p className="usr-meta">Catálogo de permissões indisponível.</p>
              )}
            </div>

            <div className="usr-fld">
              <span>
                Foto ({ladoPx}×{ladoPx} — clique para escolher)
              </span>
              <div className="usr-avatar-preview">
                <AvatarUsuario
                  imageUrl={form.imageUrl}
                  nome={form.nome || 'U'}
                  label={
                    form.imageUrl
                      ? (presets.find((a) => a.imageUrl === form.imageUrl)
                          ?.label ?? 'Selecionada')
                      : 'Sem foto'
                  }
                  tamanho={88}
                />
                <p>
                  {form.imageUrl
                    ? (presets.find((a) => a.imageUrl === form.imageUrl)
                        ?.label ?? 'Foto selecionada')
                    : 'Nenhuma foto — use as opções abaixo'}
                </p>
              </div>
              <div className="usr-avatar-grupo">
                <span className="usr-avatar-grupo-titulo">Opções</span>
                <div className="usr-avatar-grid">
                  <AvatarUsuario
                    imageUrl={null}
                    nome={form.nome || '?'}
                    label="Sem foto"
                    selecionado={form.imageUrl == null}
                    onClick={() => setForm((f) => ({ ...f, imageUrl: null }))}
                    tamanho={56}
                  />
                  {presetsMasculinos.map((a) => (
                    <AvatarUsuario
                      key={a.imageUrl}
                      imageUrl={a.imageUrl}
                      nome={form.nome || 'U'}
                      label={a.label}
                      selecionado={form.imageUrl === a.imageUrl}
                      onClick={() =>
                        setForm((f) => ({ ...f, imageUrl: a.imageUrl }))
                      }
                      tamanho={56}
                    />
                  ))}
                  {presetsFemininos.map((a) => (
                    <AvatarUsuario
                      key={a.imageUrl}
                      imageUrl={a.imageUrl}
                      nome={form.nome || 'U'}
                      label={a.label}
                      selecionado={form.imageUrl === a.imageUrl}
                      onClick={() =>
                        setForm((f) => ({ ...f, imageUrl: a.imageUrl }))
                      }
                      tamanho={56}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="usr-modal-acoes">
              <button
                type="button"
                className="usr-btn"
                onClick={() => setModal(null)}
                disabled={salvando}
              >
                Cancelar
              </button>
              <button type="submit" className="usr-btn pri" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}
