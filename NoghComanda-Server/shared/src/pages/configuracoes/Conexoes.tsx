import { useEffect, useState, type FormEvent } from 'react'
import {
  alterarPortaConexao,
  buscarConexoes,
  type StatusConexoesApi,
} from '../../api/conexoes'
import { API_BASE, setApiPorta } from '../../api/config'
import { mensagemErro } from './labels'
import QrCodeCanvas from './QrCodeCanvas'
import './Conexoes.css'

export default function Conexoes() {
  const [status, setStatus] = useState<StatusConexoesApi | null>(null)
  const [porta, setPorta] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [apiBaseUi, setApiBaseUi] = useState(API_BASE)
  const [ipQr, setIpQr] = useState<string | null>(null)

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      const s = await buscarConexoes()
      setStatus(s)
      setPorta(String(s.porta))
      setApiBaseUi(API_BASE)
      const sugerido =
        s.clienteSugerido?.endereco && s.clienteSugerido.endereco !== '127.0.0.1'
          ? s.clienteSugerido.endereco
          : s.ips[0]?.endereco ?? null
      setIpQr((atual) => atual ?? sugerido)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar as conexões.'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  async function salvarPorta(e: FormEvent) {
    e.preventDefault()
    const n = Number(porta)
    if (!Number.isInteger(n) || n < 1 || n > 65535) {
      setErro('Informe uma porta válida (1–65535).')
      return
    }
    if (n === 6666) {
      setErro('A porta 6666 é bloqueada por navegadores. Escolha outra.')
      return
    }
    if (status && n === status.porta) {
      setOk('A porta já está em uso.')
      return
    }

    setSalvando(true)
    setErro('')
    setOk('')
    try {
      const s = await alterarPortaConexao(n)
      const novaBase = setApiPorta(s.porta)
      setStatus(s)
      setPorta(String(s.porta))
      setApiBaseUi(novaBase)
      setOk(`Porta alterada para ${s.porta}. Recarregando o painel…`)
      // Electron / browser: ir para a nova porta do admin
      const host = window.location.hostname || '127.0.0.1'
      window.setTimeout(() => {
        window.location.href = `http://${host}:${s.porta}/`
      }, 600)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível alterar a porta.'))
      try {
        await carregar()
      } catch {
        /* ignore */
      }
    } finally {
      setSalvando(false)
    }
  }

  const clienteAtivo =
    status?.clientes?.find((c) => c.endereco === ipQr) ??
    status?.clienteSugerido ??
    null

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Conexões</h2>
          <p>
            Porta da API (mesma do Client em modo Prod) e QR para abrir o
            Nogh Comanda no celular pela rede local.
          </p>
        </div>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? <p className="cfg-banner ok">{ok}</p> : null}

      {carregando && !status ? (
        <p className="cx-muted">Carregando…</p>
      ) : status ? (
        <>
          <div className="cx-bloco cx-qr-bloco">
            <h3 className="cx-titulo">Celular · Client (QR)</h3>
            <p className="cx-hint">
              No mesmo Wi‑Fi, escaneie o QR para abrir o front{' '}
              <strong>usuário</strong> já apontando para esta API. No app
              Electron do Client use o IP + porta abaixo (preset Prod).
            </p>

            {status.ips.length === 0 ? (
              <p className="cx-muted">
                Nenhum IP de LAN. Conecte o PC à rede Wi‑Fi/cabo.
              </p>
            ) : (
              <>
                <label className="cx-select-ip">
                  IP para o QR
                  <select
                    value={ipQr ?? ''}
                    onChange={(e) => setIpQr(e.target.value || null)}
                  >
                    {status.ips.map((ip) => (
                      <option key={ip.endereco} value={ip.endereco}>
                        {ip.endereco} ({ip.interface})
                      </option>
                    ))}
                  </select>
                </label>

                {clienteAtivo ? (
                  <div className="cx-qr-row">
                    <QrCodeCanvas
                      value={clienteAtivo.cliente}
                      tamanho={220}
                      titulo="Abrir Client no celular"
                    />
                    <div className="cx-qr-meta">
                      <p>
                        <strong>Link</strong>
                      </p>
                      <code className="cx-link-break">{clienteAtivo.cliente}</code>
                      <p className="cx-hint" style={{ marginTop: 12 }}>
                        API: <code>{clienteAtivo.api}</code>
                      </p>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            clienteAtivo.cliente,
                          )
                          setOk('Link do Client copiado.')
                        }}
                      >
                        Copiar link
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <details className="cx-avancado">
            <summary>Porta, IPs e este computador</summary>
            <p className="cx-hint">
              Só mexa aqui se o celular ou o app do operador não achar a casa.
              Trocar a porta reconecta todo mundo.
            </p>

          <div className="cx-bloco">
            <h3 className="cx-titulo">Este computador</h3>
            <dl className="cx-dl">
              <div>
                <dt>Hostname</dt>
                <dd>{status.hostname}</dd>
              </div>
              <div>
                <dt>Porta atual</dt>
                <dd>
                  <code>{status.porta}</code>
                </dd>
              </div>
              <div>
                <dt>API neste navegador</dt>
                <dd>
                  <code>{apiBaseUi}</code>
                </dd>
              </div>
            </dl>
          </div>

          <div className="cx-bloco">
            <h3 className="cx-titulo">IPs na rede local</h3>
            <p className="cx-hint">
              No Client Electron (preset Prod): IP + porta{' '}
              <code>{status.porta}</code> (front em <code>/usuario</code>).
            </p>
            {status.ips.length === 0 ? (
              <p className="cx-muted">Nenhum IPv4 externo encontrado.</p>
            ) : (
              <ul className="cx-ips">
                {status.ips.map((ip) => (
                  <li key={`${ip.interface}-${ip.endereco}`}>
                    <code className="cx-ip">{ip.endereco}</code>
                    <span className="cx-iface">{ip.interface}</span>
                    <code className="cx-url">
                      http://{ip.endereco}:{status.porta}/api
                    </code>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form className="cx-form" onSubmit={(e) => void salvarPorta(e)}>
            <h3 className="cx-titulo">Alterar porta</h3>
            <p className="cx-hint">
              Vale na hora e grava no <code>.env</code>. O Client e o QR passam
              a usar a nova porta — reconecte o Client se já estiver aberto.
            </p>
            <label htmlFor="cx-porta">
              Porta da API
              <input
                id="cx-porta"
                type="number"
                min={1}
                max={65535}
                value={porta}
                onChange={(e) => setPorta(e.target.value)}
                disabled={salvando}
                required
              />
            </label>
            <div className="cx-acoes">
              <button type="submit" className="btn btn-pri" disabled={salvando}>
                {salvando ? 'Aplicando…' : 'Aplicar porta'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={salvando || carregando}
                onClick={() => void carregar()}
              >
                Atualizar
              </button>
            </div>
          </form>
          </details>
        </>
      ) : null}
    </section>
  )
}
