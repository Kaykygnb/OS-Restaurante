import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  comprasSugeridas,
  criarItemEstoque,
  entradaManual,
  importarNfeXml,
  listarAlertasEstoque,
  listarItensEstoque,
  painelEstoque,
  registrarPerdaApi,
  usosItemEstoqueApi,
  type EstoqueAlertaApi,
  type ItemEstoqueApi,
  type PainelEstoqueApi,
} from '../api/estoque'
import {
  formatarCentavos,
  formatarMicroEmReais,
  formatarQuantidadeLegivel,
  paraMilesimos,
  situacaoSaldo,
} from './estoque/formatadores'
import './Estoque.css'

type Aba =
  | 'painel'
  | 'itens'
  | 'novo'
  | 'entrada'
  | 'perda'
  | 'nfe'
  | 'alertas'
  | 'compras'

const MOTIVOS_PERDA = [
  'Venceu',
  'Quebrou/Derramou',
  'Queimou/Erro de preparo',
  'Estragou',
  'Outro',
] as const

export default function Estoque() {
  const [aba, setAba] = useState<Aba>('painel')
  const [itens, setItens] = useState<ItemEstoqueApi[]>([])
  const [alertas, setAlertas] = useState<EstoqueAlertaApi[]>([])
  const [compras, setCompras] = useState<
    Array<
      ItemEstoqueApi & {
        sugeridoCompra?: number
        unidadeCompra?: string
      }
    >
  >([])
  const [painel, setPainel] = useState<PainelEstoqueApi | null>(null)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  // cadastro
  const [novoNome, setNovoNome] = useState('')
  const [novoTipo, setNovoTipo] = useState('INSUMO')
  const [novoUnidade, setNovoUnidade] = useState('UN')
  const [novoMinimo, setNovoMinimo] = useState('')
  const [novoCusto, setNovoCusto] = useState('')
  const [novoSaldo, setNovoSaldo] = useState('')
  const [novoCategoria, setNovoCategoria] = useState('')
  const [completo, setCompleto] = useState(false)

  // entrada
  const [entItemId, setEntItemId] = useState('')
  const [entQtd, setEntQtd] = useState('1')
  const [entCustoTotal, setEntCustoTotal] = useState('')

  // perda
  const [perdaItemId, setPerdaItemId] = useState('')
  const [perdaQtd, setPerdaQtd] = useState('1')
  const [perdaMotivo, setPerdaMotivo] = useState<(typeof MOTIVOS_PERDA)[number] | ''>(
    '',
  )
  const [perdaOutro, setPerdaOutro] = useState('')

  const [xml, setXml] = useState('')
  const [nfeResultado, setNfeResultado] = useState<unknown>(null)
  const [itemDetalheId, setItemDetalheId] = useState<number | null>(null)
  const [usos, setUsos] = useState<
    Array<{ tipo: string; produtoNome?: string; categoriaNome?: string }>
  >([])

  const carregar = useCallback(async () => {
    setErro('')
    try {
      const [i, a, c, p] = await Promise.all([
        listarItensEstoque({ busca: busca || undefined }),
        listarAlertasEstoque(),
        comprasSugeridas(),
        painelEstoque(),
      ])
      setItens(i)
      setAlertas(a)
      setCompras(c)
      setPainel(p)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao carregar estoque')
    }
  }, [busca])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const perdaPreview = useMemo(() => {
    const item = itens.find((i) => i.id === Number(perdaItemId))
    if (!item) return null
    const milesimos = paraMilesimos(Number(perdaQtd) || 0, 1000)
    const centavos = Math.round(
      (milesimos * item.custoMedioAtual) / 10_000_000,
    )
    return { item, milesimos, centavos }
  }, [itens, perdaItemId, perdaQtd])

  async function criarItem(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    const saldo = Number(novoSaldo)
    const custo = Number(novoCusto)
    if (completo && saldo > 0 && !(custo > 0)) {
      const seguir = window.confirm(
        'Sem custo, o lucro dos pratos com este item vai aparecer errado. Quer informar agora?\n\nOK = voltar | Cancelar = salvar sem custo',
      )
      if (seguir) return
    }
    try {
      const r = await criarItemEstoque({
        nome: novoNome,
        tipo: novoTipo,
        unidadeBase: novoUnidade,
        categoria: novoCategoria || undefined,
        estoqueMinimoMilesimos: novoMinimo
          ? paraMilesimos(Number(novoMinimo), 1000)
          : 0,
        custoUnitCentavos: custo > 0 ? Math.round(custo * 100) : 0,
        saldoInicialUnidades: saldo > 0 ? saldo : undefined,
      })
      setNovoNome('')
      setNovoMinimo('')
      setNovoCusto('')
      setNovoSaldo('')
      setOk(
        r.avisoSemCusto
          ? 'Item criado (saldo sem custo — margem pode ficar errada)'
          : r.item.custoMedioAtual <= 0
            ? 'Item criado — selo sem custo'
            : 'Item criado',
      )
      setAba('itens')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao criar')
    }
  }

  async function enviarEntrada(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    const qtd = Number(entQtd)
    const total = Number(entCustoTotal)
    if (!(qtd > 0)) {
      setErro('Informe a quantidade')
      return
    }
    try {
      await entradaManual({
        itemId: Number(entItemId),
        quantidadeUnidades: qtd,
        custoUnitCentavos: Math.round((total / qtd) * 100),
        motivo: 'Entrada sem nota',
      })
      setOk('Entrada registrada')
      setAba('painel')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha na entrada')
    }
  }

  async function enviarPerda(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    const motivo =
      perdaMotivo === 'Outro' ? perdaOutro.trim() : String(perdaMotivo)
    if (!motivo || motivo.length < 3) {
      setErro('Escolha o motivo da perda')
      return
    }
    if (!perdaPreview) return
    try {
      const r = await registrarPerdaApi({
        itemId: perdaPreview.item.id,
        quantidadeMilesimos: perdaPreview.milesimos,
        motivo,
      })
      setOk(
        r.pendente
          ? r.mensagem || 'Perda enviada para aprovação do gerente'
          : `Perda de ${formatarCentavos(r.valorCentavos || perdaPreview.centavos)} registrada`,
      )
      setPerdaMotivo('')
      setPerdaOutro('')
      setAba('painel')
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
      setOk('XML importado — confira os vínculos')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha no XML')
    }
  }

  function ir(destino: Aba) {
    setErro('')
    setOk('')
    setAba(destino)
  }

  return (
    <div className="estoque">
      <header className="estoque-topo">
        <div>
          <h1>Estoque</h1>
          <p>Entre um atendimento e outro — poucos toques</p>
        </div>
        <button type="button" className="estoque-btn" onClick={() => void carregar()}>
          Atualizar
        </button>
      </header>

      <nav className="estoque-abas">
        {(
          [
            ['painel', 'Painel'],
            ['itens', 'Itens'],
            ['novo', '+ Novo'],
            ['entrada', 'Entrada'],
            ['perda', 'Perda'],
            ['nfe', 'Nota'],
            ['compras', 'Compras'],
            ['alertas', 'Alertas'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={aba === id ? 'ativa' : ''}
            onClick={() => ir(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {erro ? <p className="estoque-erro">{erro}</p> : null}
      {ok ? <p className="estoque-ok">{ok}</p> : null}

      {aba === 'painel' && painel ? (
        <section className="estoque-painel">
          <div className="estoque-cards">
            <button type="button" className="estoque-card" onClick={() => ir('itens')}>
              <strong>{painel.abaixoMinimo}</strong>
              <span>abaixo do mínimo</span>
            </button>
            <button type="button" className="estoque-card alerta" onClick={() => ir('itens')}>
              <strong>{painel.saldoNegativo}</strong>
              <span>saldo negativo</span>
            </button>
            <div className="estoque-card">
              <strong>{formatarCentavos(painel.perdasSemanaCentavos)}</strong>
              <span>perdas da semana</span>
            </div>
            <div className="estoque-card">
              <strong>{formatarCentavos(painel.valorParadoCentavos)}</strong>
              <span>parado em estoque</span>
            </div>
            {painel.perdasPendentes > 0 ? (
              <div className="estoque-card alerta">
                <strong>{painel.perdasPendentes}</strong>
                <span>perdas aguardando gerente</span>
              </div>
            ) : null}
          </div>

          <div className="estoque-acoes">
            <button type="button" className="estoque-acao" onClick={() => ir('entrada')}>
              Entrada de mercadoria
            </button>
            <button type="button" className="estoque-acao" onClick={() => ir('perda')}>
              Lançar perda
            </button>
            <button type="button" className="estoque-acao" onClick={() => ir('nfe')}>
              Importar nota
            </button>
            <button type="button" className="estoque-acao" onClick={() => ir('compras')}>
              Lista de compras
            </button>
            <button type="button" className="estoque-acao primaria" onClick={() => ir('novo')}>
              + Novo item
            </button>
          </div>

          <p className="estoque-dica" style={{ marginTop: '1rem' }}>
            <strong>Ficha técnica</strong> não fica aqui — abra{' '}
            <button
              type="button"
              className="estoque-link"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('nogh-navegar', {
                    detail: { pagina: 'cardapio' },
                  }),
                )
              }
            >
              Catálogo
            </button>
            , edite um produto e toque na aba <strong>Ficha técnica</strong>.
          </p>
        </section>
      ) : null}

      {aba === 'itens' ? (
        <section>
          <input
            className="estoque-busca"
            placeholder="Buscar por nome ou código de barras…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <table className="estoque-tabela">
            <thead>
              <tr>
                <th>Item</th>
                <th>Saldo</th>
                <th>Custo médio</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const sit = situacaoSaldo(i.saldoAtual, i.estoqueMinimo)
                return (
                  <tr
                    key={i.id}
                    className={`sit-${sit} estoque-row`}
                    onClick={() => {
                      setItemDetalheId(i.id)
                      void usosItemEstoqueApi(i.id)
                        .then((r) => setUsos(r.usos))
                        .catch(() => setUsos([]))
                    }}
                  >
                    <td>
                      <strong>{i.nome}</strong>
                      <small>
                        {i.tipo}
                        {i.custoMedioAtual <= 0 ? ' · sem custo' : ''}
                      </small>
                    </td>
                    <td>
                      {formatarQuantidadeLegivel(
                        i.saldoAtual,
                        i.unidadeBase,
                        i.conversoes,
                      )}
                    </td>
                    <td>{formatarMicroEmReais(i.custoMedioAtual)}</td>
                    <td>{sit}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {itemDetalheId ? (
            <div className="estoque-detalhe">
              <h3>
                {itens.find((x) => x.id === itemDetalheId)?.nome || 'Item'}
              </h3>
              <p className="estoque-dica">Usado no cardápio:</p>
              {usos.length === 0 ? (
                <p className="estoque-dica">
                  Ainda não ligado a nenhum produto. No Catálogo → editar produto
                  → Ficha técnica → vincular.
                </p>
              ) : (
                <ul className="estoque-lista">
                  {usos.map((u, idx) => (
                    <li key={idx}>
                      {u.tipo === 'produto'
                        ? `${u.categoriaNome || 'Catálogo'} · ${u.produtoNome}`
                        : u.tipo === 'adicional'
                          ? `Adicional · ${u.produtoNome || u.categoriaNome || ''}`
                          : u.tipo}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="estoque-btn"
                onClick={() => setItemDetalheId(null)}
              >
                Fechar
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {aba === 'novo' ? (
        <form className="estoque-form" onSubmit={criarItem}>
          <h2>Novo item</h2>
          <p className="estoque-dica">Só nome, tipo e unidade são obrigatórios.</p>
          <input
            placeholder="Nome (ex.: Queijo mussarela)"
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            required
            autoFocus
          />
          <select value={novoTipo} onChange={(e) => setNovoTipo(e.target.value)}>
            <option value="REVENDA">Revenda</option>
            <option value="INSUMO">Insumo</option>
            <option value="PREPARO">Preparo da casa</option>
          </select>
          <select
            value={novoUnidade}
            onChange={(e) => setNovoUnidade(e.target.value)}
          >
            <option value="UN">un</option>
            <option value="G">g</option>
            <option value="ML">ml</option>
          </select>

          <label className="estoque-check">
            <input
              type="checkbox"
              checked={completo}
              onChange={(e) => setCompleto(e.target.checked)}
            />
            Preencher detalhes agora (mínimo, custo, saldo…)
          </label>

          {completo ? (
            <>
              <input
                placeholder="Categoria (ex.: Laticínios)"
                value={novoCategoria}
                onChange={(e) => setNovoCategoria(e.target.value)}
              />
              <label>
                Estoque mínimo (na unidade de controle)
                <input
                  type="number"
                  step="0.001"
                  value={novoMinimo}
                  onChange={(e) => setNovoMinimo(e.target.value)}
                />
              </label>
              <label>
                Custo inicial (R$ / unidade)
                <input
                  type="number"
                  step="0.01"
                  value={novoCusto}
                  onChange={(e) => setNovoCusto(e.target.value)}
                />
              </label>
              <label>
                Saldo inicial
                <input
                  type="number"
                  step="0.001"
                  value={novoSaldo}
                  onChange={(e) => setNovoSaldo(e.target.value)}
                />
              </label>
            </>
          ) : null}

          <button type="submit">Salvar item</button>
        </form>
      ) : null}

      {aba === 'entrada' ? (
        <form className="estoque-form" onSubmit={enviarEntrada}>
          <h2>Entrada sem nota</h2>
          <select
            value={entItemId}
            onChange={(e) => setEntItemId(e.target.value)}
            required
          >
            <option value="">Escolha o item…</option>
            {itens.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome}
              </option>
            ))}
          </select>
          <label>
            Quantidade
            <input
              type="number"
              step="0.001"
              value={entQtd}
              onChange={(e) => setEntQtd(e.target.value)}
              required
            />
          </label>
          <label>
            Valor total pago (R$)
            <input
              type="number"
              step="0.01"
              value={entCustoTotal}
              onChange={(e) => setEntCustoTotal(e.target.value)}
              required
            />
          </label>
          <button type="submit">Registrar entrada</button>
        </form>
      ) : null}

      {aba === 'perda' ? (
        <form className="estoque-form" onSubmit={enviarPerda}>
          <h2>Lançar perda</h2>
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
            Quantidade (unidades / kg / L conforme o item)
            <input
              type="number"
              step="0.001"
              className="estoque-qtd-grande"
              value={perdaQtd}
              onChange={(e) => setPerdaQtd(e.target.value)}
              required
            />
          </label>

          <div className="estoque-motivos">
            {MOTIVOS_PERDA.map((m) => (
              <button
                key={m}
                type="button"
                className={perdaMotivo === m ? 'ativa' : ''}
                onClick={() => setPerdaMotivo(m)}
              >
                {m}
              </button>
            ))}
          </div>
          {perdaMotivo === 'Outro' ? (
            <input
              placeholder="Descreva o motivo…"
              value={perdaOutro}
              onChange={(e) => setPerdaOutro(e.target.value)}
              required
            />
          ) : null}

          {perdaPreview ? (
            <p className="estoque-preview">
              Valor da perda:{' '}
              <strong>{formatarCentavos(perdaPreview.centavos)}</strong>
            </p>
          ) : null}

          <button type="submit">Confirmar perda</button>
        </form>
      ) : null}

      {aba === 'nfe' ? (
        <form className="estoque-form" onSubmit={enviarNfe}>
          <h2>Entrada por nota (XML)</h2>
          <textarea
            rows={10}
            value={xml}
            onChange={(e) => setXml(e.target.value)}
            placeholder="Cole o XML da nota de compra…"
            required
          />
          <button type="submit">Importar e conferir</button>
          {nfeResultado ? (
            <pre className="estoque-pre">{JSON.stringify(nfeResultado, null, 2)}</pre>
          ) : null}
        </form>
      ) : null}

      {aba === 'compras' ? (
        <ul className="estoque-lista">
          {compras.length === 0 ? (
            <li>Nada abaixo do mínimo — ótimo.</li>
          ) : null}
          {compras.map((i) => (
            <li key={i.id}>
              <strong>{i.nome}</strong>
              <span>
                {' '}
                · comprar {i.sugeridoCompra} {i.unidadeCompra}
                {' '}
                (saldo{' '}
                {formatarQuantidadeLegivel(
                  i.saldoAtual,
                  i.unidadeBase,
                  i.conversoes,
                )}
                )
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {aba === 'alertas' ? (
        <ul className="estoque-lista">
          {alertas.length === 0 ? <li>Nenhum alerta aberto</li> : null}
          {alertas.map((a) => (
            <li key={a.id}>
              <strong>{a.tipo}</strong> — {a.mensagem}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
