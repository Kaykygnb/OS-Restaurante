import { useEffect, useState, type FormEvent } from 'react'
import {
  definirQuantidadeMesas,
  listarMesas,
  removerMesa,
  type MesaApi,
} from '../../api/mesas'
import { mensagemErro } from './labels'
import './Mesas.css'

export default function Mesas() {
  const [lista, setLista] = useState<MesaApi[]>([])
  const [quantidade, setQuantidade] = useState('0')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      const mesas = await listarMesas()
      setLista(mesas)
      setQuantidade(String(mesas.length))
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar as mesas.'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  async function aplicarQuantidade(e: FormEvent) {
    e.preventDefault()
    const n = Number(quantidade)
    if (!Number.isSafeInteger(n) || n < 0) {
      setErro('Informe um número inteiro ≥ 0.')
      return
    }
    setSalvando(true)
    setErro('')
    setOk('')
    try {
      const mesas = await definirQuantidadeMesas(n)
      setLista(mesas)
      setQuantidade(String(mesas.length))
      setOk(`Agora há ${mesas.length} mesa(s) ativa(s).`)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível alterar a quantidade.'))
    } finally {
      setSalvando(false)
    }
  }

  async function desativar(m: MesaApi) {
    if (m.ocupacao === 'OCUPADA') {
      setErro(`Mesa ${m.numero} está ocupada — feche a venda antes.`)
      return
    }
    if (!window.confirm(`Desativar mesa ${m.numero}?`)) return
    setSalvando(true)
    setErro('')
    try {
      await removerMesa(m.id)
      await carregar()
      setOk(`Mesa ${m.numero} desativada.`)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível desativar.'))
    } finally {
      setSalvando(false)
    }
  }

  const livres = lista.filter((m) => m.ocupacao === 'LIVRE').length
  const ocupadas = lista.filter((m) => m.ocupacao === 'OCUPADA').length

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Mesas</h2>
          <p>
            Quantidade e status. Ocupada só com venda que já tem produto — venda
            vazia é cancelada (não há rascunho).
          </p>
        </div>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? <p className="cfg-banner ok">{ok}</p> : null}

      <form className="mesas-qtd" onSubmit={(e) => void aplicarQuantidade(e)}>
        <label htmlFor="mesas-qtd-input">
          Quantidade de mesas
          <input
            id="mesas-qtd-input"
            type="number"
            min={0}
            max={200}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            disabled={salvando}
          />
        </label>
        <button type="submit" className="btn btn-pri" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Aplicar'}
        </button>
        {!carregando ? (
          <span className="mesas-resumo">
            {lista.length} ativas · {livres} livres · {ocupadas} ocupadas
          </span>
        ) : null}
      </form>

      {carregando ? (
        <div className="cfg-vazio">
          <h3>Carregando…</h3>
        </div>
      ) : lista.length === 0 ? (
        <div className="cfg-vazio">
          <h3>Nenhuma mesa</h3>
          <p>Defina a quantidade acima para criar mesas 1, 2, 3…</p>
        </div>
      ) : (
        <div className="mesas-grade">
          {lista.map((m) => (
            <article
              key={m.id}
              className={`mesas-card ${m.ocupacao === 'OCUPADA' ? 'ocupada' : 'livre'}`}
            >
              <header className="mesas-card-topo">
                <strong>Mesa {m.numero}</strong>
                <span className={`mesas-badge ${m.ocupacao.toLowerCase()}`}>
                  {m.ocupacao === 'OCUPADA' ? 'Ocupada' : 'Livre'}
                </span>
              </header>

              {m.ocupacao === 'OCUPADA' && m.vendaCodigo ? (
                <p className="mesas-venda">Venda {m.vendaCodigo}</p>
              ) : (
                <p className="mesas-venda muted">Livre</p>
              )}

              <div className="mesas-card-acoes">
                <button
                  type="button"
                  className="btn"
                  disabled={salvando || m.ocupacao === 'OCUPADA'}
                  onClick={() => void desativar(m)}
                >
                  Desativar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
