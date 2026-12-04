import { useState, type FormEvent } from 'react'
import { loginConta, type ContaApi } from '../api/conta'
import { ApiError } from '../api/http'
import './LoginConta.css'

type Props = {
  onSucesso: (conta: ContaApi) => void
}

export default function LoginConta({ onSucesso }: Props) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    setEnviando(true)
    setErro('')
    try {
      const conta = await loginConta({
        email: email.trim(),
        senha,
      })
      onSucesso(conta)
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível entrar. Tente de novo.',
      )
      setSenha('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login-conta">
      <form className="login-conta-card" onSubmit={(e) => void enviar(e)}>
        <div className="login-conta-marca">
          <strong>Nogh Comanda</strong>
          <span>Painel · conta da loja</span>
        </div>

        <h1>Entrar</h1>
        <p className="login-conta-sub">
          Painel de gestão e consulta. Operação (PDV/vendas) fica no app do
          usuário.
        </p>

        <label className="login-fld">
          <span>E-mail</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
            disabled={enviando}
          />
        </label>

        <label className="login-fld">
          <span>Senha</span>
          <input
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            disabled={enviando}
          />
        </label>

        {erro ? (
          <p className="login-conta-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <button
          type="submit"
          className="login-conta-btn"
          disabled={enviando || !email.trim() || !senha}
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
