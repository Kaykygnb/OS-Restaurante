import { useCallback, useEffect, useState } from 'react'
import {
  comprasSugeridas,
  criarItemEstoque,
  entradaManual,
  importarNfeXml,
  listarAlertasEstoque,
  listarItensEstoque,
  registrarPerdaApi,
  type EstoqueAlertaApi,
  type ItemEstoqueApi,
} from '../api/estoque'
import './Estoque.css'

function formatarSaldo(milesimos: number, unidade: string) {
  const u = milesimos / 1000
  return `${u.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unidade.toLowerCase()}`
}

function microParaReais(micro: number) {
  return (micro / 1_000_000).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

type Aba = 'itens' | 'entrada' | 'perda' | 'nfe' | 'alertas' | 'compras'

export default function Estoque() {
  const [aba, setAba] = useState<Aba>('itens')
  const [itens, setItens] = useState<ItemEstoqueApi[]>([])
  const [alertas, setAlertas] = useState<EstoqueAlertaApi[]>([])
  const [compras, setCompras] = useState<ItemEstoqueApi[]>([])
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  const [novoNome, setNovoNome] = useState('')
  const [novoTipo, setNovoTipo] = useState('REVENDA')
  const [novoUnidade, setNovoUnidade] = useState('UN')

  const [entItemId, setEntItemId] = useState('')
  const [entQtd, setEntQtd] = useState('1')
  const [entCusto, setEntCusto] = useState('0')

  const [perdaItemId, setPerdaItemId] = useState('')
  const [perdaQtd, setPerdaQtd] = useState('1000')
  const [perdaMotivo, setPerdaMotivo] = useState('')

  const [xml, setXml] = useState('')
  const [nfeResultado, setNfeResultado] = useState<unknown>(null)

  const carregar = useCallback(async () => {
    setErro('')
    try {
      const [i, a, c] = await Promise.all([
        listarItensEstoque(),
        listarAlertasEstoque(),
        comprasSugeridas(),
      ])
      setItens(i)
      setAlertas(a)
      setCompras(c)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao carregar estoque')
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function criarItem(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    try {
      await criarItemEstoque({
        nome: novoNome,
        tipo: novoTipo,
        unidadeBase: novoUnidade,
      })
      setNovoNome('')
      setOk('Item criado')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao criar')
    }
  }

  async function enviarEntrada(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    try {
      await entradaManual({
        itemId: Number(entItemId),
        quantidadeUnidades: Number(entQtd),
        custoUnitCentavos: Math.round(Number(entCusto) * 100),
      })
      setOk('Entrada registrada')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha na entrada')
    }
  }

  async function enviarPerda(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    try {
      await registrarPerdaApi({
        itemId: Number(perdaItemId),
        quantidadeMilesimos: Number(perdaQtd),
        motivo: perdaMotivo,
      })
      setOk('Perda registrada')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha na perda')
    }
  }

  async function enviarNfe(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    try {
      const r = await importarNfeXml(xml)
      setNfeResultado(r)
      setOk('XML importado — confira vínculos e confirme na API')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha no XML')
    }
  }

  return (
    <div className="estoque">
      <header className="estoque-topo">
        <div>
          <h1>Estoque</h1>
          <p>Livro-razão · saldo nunca é editado direto</p>
        </div>
        <button type="button" className="estoque-btn" onClick={() => void carregar()}>
          Atualizar
        </button>
      </header>

      <nav className="estoque-abas">
        {(
          [
            ['itens', 'Itens'],
            ['entrada', 'Entrada'],
            ['perda', 'Perdas'],
            ['nfe', 'NF-e'],
            ['alertas', 'Alertas'],
            ['compras', 'Compras'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={aba === id ? 'ativa' : ''}
            onClick={() => setAba(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {erro ? <p className="estoque-erro">{erro}</p> : null}
      {ok ? <p className="estoque-ok">{ok}</p> : null}

      {aba === 'itens' ? (
        <section className="estoque-painel">
          <form className="estoque-form" onSubmit={criarItem}>
            <h2>Novo item</h2>
            <input
              placeholder="Nome"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              required
            />
            <select value={novoTipo} onChange={(e) => setNovoTipo(e.target.value)}>
              <option value="REVENDA">Revenda</option>
              <option value="INSUMO">Insumo</option>
              <option value="PREPARO">Preparo</option>
            </select>
            <select
              value={novoUnidade}
              onChange={(e) => setNovoUnidade(e.target.value)}
            >
              <option value="UN">UN</option>
              <option value="G">G</option>
              <option value="ML">ML</option>
            </select>
            <button type="submit">Criar</button>
          </form>

          <table className="estoque-tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Tipo</th>
                <th>Saldo</th>
                <th>Custo médio</th>
                <th>Mínimo</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => (
                <tr key={i.id} className={i.saldoAtual < i.estoqueMinimo ? 'baixo' : ''}>
                  <td>{i.nome}</td>
                  <td>{i.tipo}</td>
                  <td>{formatarSaldo(i.saldoAtual, i.unidadeBase)}</td>
                  <td>{microParaReais(i.custoMedioAtual)}</td>
                  <td>{formatarSaldo(i.estoqueMinimo, i.unidadeBase)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {aba === 'entrada' ? (
        <form className="estoque-form" onSubmit={enviarEntrada}>
          <h2>Entrada manual</h2>
          <select
            value={entItemId}
            onChange={(e) => setEntItemId(e.target.value)}
            required
          >
            <option value="">Item…</option>
            {itens.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
          <label>
            Quantidade (unidades)
            <input
              type="number"
              step="0.001"
              value={entQtd}
              onChange={(e) => setEntQtd(e.target.value)}
              required
            />
          </label>
          <label>
            Custo unitário (R$)
            <input
              type="number"
              step="0.01"
              value={entCusto}
              onChange={(e) => setEntCusto(e.target.value)}
              required
            />
          </label>
          <button type="submit">Registrar entrada</button>
        </form>
      ) : null}

      {aba === 'perda' ? (
        <form className="estoque-form" onSubmit={enviarPerda}>
          <h2>Registrar perda</h2>
          <select
            value={perdaItemId}
            onChange={(e) => setPerdaItemId(e.target.value)}
            required
          >
            <option value="">Item…</option>
            {itens.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
          <label>
            Quantidade (milésimos)
            <input
              type="number"
              value={perdaQtd}
              onChange={(e) => setPerdaQtd(e.target.value)}
              required
            />
          </label>
          <label>
            Motivo
            <input
              value={perdaMotivo}
              onChange={(e) => setPerdaMotivo(e.target.value)}
              placeholder="vencido, quebra, queimou…"
              required
            />
          </label>
          <button type="submit">Registrar perda</button>
        </form>
      ) : null}

      {aba === 'nfe' ? (
        <form className="estoque-form" onSubmit={enviarNfe}>
          <h2>Importar XML de NF-e</h2>
          <textarea
            rows={12}
            value={xml}
            onChange={(e) => setXml(e.target.value)}
            placeholder="Cole o XML da nota de compra…"
            required
          />
          <button type="submit">Importar</button>
          {nfeResultado ? (
            <pre className="estoque-pre">{JSON.stringify(nfeResultado, null, 2)}</pre>
          ) : null}
        </form>
      ) : null}

      {aba === 'alertas' ? (
        <ul className="estoque-lista">
          {alertas.length === 0 ? <li>Nenhum alerta</li> : null}
          {alertas.map((a) => (
            <li key={a.id}>
              <strong>{a.tipo}</strong> — {a.mensagem}
            </li>
          ))}
        </ul>
      ) : null}

      {aba === 'compras' ? (
        <ul className="estoque-lista">
          {compras.length === 0 ? <li>Nada abaixo do mínimo</li> : null}
          {compras.map((i) => (
            <li key={i.id}>
              {i.nome}: {formatarSaldo(i.saldoAtual, i.unidadeBase)} (mín.{' '}
              {formatarSaldo(i.estoqueMinimo, i.unidadeBase)})
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
