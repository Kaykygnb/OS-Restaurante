import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../api/http'
import {
  atualizarMeuPerfil,
  listarAvataresUsuario,
  type AvatarUsuarioPreset,
  type UsuarioApi,
} from '../api/usuarios'
import AvatarUsuario from '../componentes/AvatarUsuario'
import './Usuarios.css'

type Props = {
  usuario: UsuarioApi
  onAtualizado: (u: UsuarioApi) => void
}

function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export default function MeuPerfil({ usuario, onAtualizado }: Props) {
  const [presets, setPresets] = useState<AvatarUsuarioPreset[]>([])
  const [nome, setNome] = useState(usuario.nome)
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(usuario.imageUrl)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  const presetsFemininos = presets.filter((a) => a.sexo === 'feminino')
  const presetsMasculinos = presets.filter((a) => a.sexo === 'masculino')

  useEffect(() => {
    setNome(usuario.nome)
    setImageUrl(usuario.imageUrl)
  }, [usuario])

  useEffect(() => {
    let vivo = true
    void (async () => {
      setCarregando(true)
      try {
        const av = await listarAvataresUsuario()
        if (vivo) setPresets(av.avatares)
      } catch (err) {
        if (vivo) {
          setErro(mensagemErro(err, 'Não foi possível carregar avatares.'))
        }
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (salvando) return
    if (senha && senha !== senha2) {
      setErro('As senhas não coincidem.')
      return
    }
    if (senha && !/^\d{4}$/.test(senha)) {
      setErro('A senha deve ter exatamente 4 dígitos.')
      return
    }
    setSalvando(true)
    setErro('')
    setOk('')
    try {
      const body: { nome: string; imageUrl: string | null; senha?: string } = {
        nome: nome.trim(),
        imageUrl,
      }
      if (senha) body.senha = senha
      const atualizado = await atualizarMeuPerfil(body)
      setSenha('')
      setSenha2('')
      onAtualizado({ ...atualizado, token: usuario.token })
      setOk('Perfil atualizado.')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar o perfil.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="usr-page">
      <header className="usr-topo">
        <div>
          <h1>Meu perfil</h1>
          <p>
            Foto, nome e senha do seu usuário. Login fixo:{' '}
            <strong>@{usuario.login}</strong>
          </p>
        </div>
      </header>

      {erro ? (
        <p className="usr-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? <p className="usr-banner ok">{ok}</p> : null}

      {carregando ? (
        <div className="usr-vazio">Carregando…</div>
      ) : (
        <form className="usr-perfil-card" onSubmit={(e) => void salvar(e)}>
          <div className="usr-fld">
            <span>Foto</span>
            <div className="usr-avatar-preview">
              <AvatarUsuario
                imageUrl={imageUrl}
                nome={nome || usuario.nome}
                tamanho={88}
              />
              <p>Escolha um avatar abaixo.</p>
            </div>
            <div className="usr-avatar-grupo">
              <span className="usr-avatar-grupo-titulo">Opções</span>
              <div className="usr-avatar-grid">
                <AvatarUsuario
                  imageUrl={null}
                  nome={nome || '?'}
                  label="Sem foto"
                  selecionado={imageUrl == null}
                  onClick={() => setImageUrl(null)}
                  tamanho={56}
                />
                {presetsMasculinos.map((a) => (
                  <AvatarUsuario
                    key={a.imageUrl}
                    imageUrl={a.imageUrl}
                    nome={nome || 'U'}
                    label={a.label}
                    selecionado={imageUrl === a.imageUrl}
                    onClick={() => setImageUrl(a.imageUrl)}
                    tamanho={56}
                  />
                ))}
                {presetsFemininos.map((a) => (
                  <AvatarUsuario
                    key={a.imageUrl}
                    imageUrl={a.imageUrl}
                    nome={nome || 'U'}
                    label={a.label}
                    selecionado={imageUrl === a.imageUrl}
                    onClick={() => setImageUrl(a.imageUrl)}
                    tamanho={56}
                  />
                ))}
              </div>
            </div>
          </div>

          <label className="usr-fld">
            <span>Nome</span>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              minLength={2}
            />
          </label>

          <label className="usr-fld">
            <span>Nova senha (4 dígitos) — vazio mantém</span>
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={senha}
              onChange={(e) =>
                setSenha(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              autoComplete="new-password"
            />
          </label>

          {senha ? (
            <label className="usr-fld">
              <span>Confirmar senha</span>
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={senha2}
                onChange={(e) =>
                  setSenha2(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                required
                autoComplete="new-password"
              />
            </label>
          ) : null}

          <div className="usr-modal-acoes">
            <button
              type="submit"
              className="usr-btn pri"
              disabled={salvando}
            >
              {salvando ? 'Salvando…' : 'Salvar perfil'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
