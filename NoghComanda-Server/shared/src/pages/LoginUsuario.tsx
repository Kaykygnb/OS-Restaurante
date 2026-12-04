import { useState, type FormEvent } from 'react'
import { loginUsuario, type UsuarioApi } from '../api/usuarios'
import { ApiError } from '../api/http'
import './LoginConta.css'

type Props = {
  onSucesso: (usuario: UsuarioApi) => void
}

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'limpar', '0', 'apagar'] as const

export default function LoginUsuario({ onSucesso }: Props) {
  const [login, setLogin] = useState('')
  const [pin, setPin] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  function tecla(t: (typeof TECLAS)[number]) {
    if (t === 'limpar') setPin('')
    else if (t === 'apagar') setPin((p) => p.slice(0, -1))
    else if (pin.length < 4) setPin((p) => p + t)
  }

  async function enviar(e?: FormEvent) {
    e?.preventDefault()
    if (enviando) return
    if (!login.trim()) {
      setErro('Informe o nome de usuário.')
      return
    }
    if (!/^\d{4}$/.test(pin)) {
      setErro('Senha deve ter exatamente 4 dígitos.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const u = await loginUsuario({ login: login.trim(), senha: pin })
      onSucesso(u)
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível entrar. Tente de novo.',
      )
      setPin('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login-conta">
      <form className="login-conta-card" onSubmit={(e) => void enviar(e)}>
        <div className="login-conta-marca">
          <strong>Nogh Comanda</strong>
          <span>Client · operador</span>
        </div>

        <h1>Entrar</h1>
        <p className="login-conta-sub">
          Login de <b>usuário</b> com senha de 4 dígitos. Mesmo sistema do
          painel — menu conforme suas permissões.
        </p>

        <label className="login-fld">
          <span>Usuário</span>
          <input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="seu.login"
            required
            disabled={enviando}
          />
        </label>

        <div className="login-fld">
          <span>Senha (4 dígitos)</span>
          <div className="login-pin-row" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="login-pin-digito">
                {i < pin.length ? '•' : ''}
              </div>
            ))}
          </div>
        </div>

        <div className="login-teclado">
          {TECLAS.map((t) => (
            <button
              key={t}
              type="button"
              className={t === 'limpar' || t === 'apagar' ? 'fantasma' : ''}
              disabled={enviando}
              onClick={() => tecla(t)}
            >
              {t === 'limpar' ? 'Limpar' : t === 'apagar' ? '⌫' : t}
            </button>
          ))}
        </div>

        {erro ? (
          <p className="login-conta-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <button
          type="submit"
          className="login-conta-btn"
          disabled={enviando || pin.length !== 4}
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
