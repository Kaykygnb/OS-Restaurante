import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  atualizarItemEstoque,
  comprasSugeridas,
  criarConversaoItem,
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
  type NfeImportResultApi,
  type PainelEstoqueApi,
} from '../api/estoque'
import ConferenciaNfe from './estoque/ConferenciaNfe'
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
  const [nfeResultado, setNfeResultado] = useState<NfeImportResultApi | null>(
    null,
  )
  const [itemDetalheId, setItemDetalheId] = useState<number | null>(null)
  const [usos, setUsos] = useState<
    Array<{ tipo: string; produtoNome?: string; categoriaNome?: string }>
  >([])
  const [editNome, setEditNome] = useState('')
  const [editCategoria, setEditCategoria] = useState('')
  const [editEan, setEditEan] = useState('')
  const [editMinimo, setEditMinimo] = useState('')
  const [editAtivo, setEditAtivo] = useState(true)
  const [convNome, setConvNome] = useState('')
  const [convFator, setConvFator] = useState('12')
  const [salvandoEdit, setSalvandoEdit] = useState(false)

  const itemEditando = useMemo(
    () => itens.find((x) => x.id === itemDetalheId) || null,
    [itens, itemDetalheId],
  )

  function abrirEdicao(i: ItemEstoqueApi) {
    setItemDetalheId(i.id)
    setEditNome(i.nome)
    setEditCategoria(i.categoria || '')
    setEditEan(i.ean || '')
    setEditMinimo(String((i.estoqueMinimo || 0) / 1000))
    setEditAtivo(i.ativo)
    setConvNome('')
    setConvFator(i.unidadeBase === 'UN' ? '12' : '1000')
    void usosItemEstoqueApi(i.id)
      .then((r) => setUsos(r.usos))
      .catch(() => setUsos([]))
  }

  async function salvarEdicao(e: React.FormEvent) {
    e.preventDefault()
    if (!itemDetalheId) return
    setErro('')
    setOk('')
    setSalvandoEdit(true)
    try {
      await atualizarItemEstoque(itemDetalheId, {
        nome: editNome,
        categoria: editCategoria || null,
        ean: editEan || null,
        estoqueMinimoMilesimos: paraMilesimos(Number(editMinimo) || 0, 1000),
        ativo: editAtivo,
      })
      setOk('Item atualizado')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao salvar item')
    } finally {
      setSalvandoEdit(false)
    }
  }

  async function adicionarConversao(e: React.FormEvent) {
    e.preventDefault()
    if (!itemDetalheId) return
    setErro('')
    setOk('')
    try {
      const unidades = Number(convFator)
      if (!(unidades > 0) || !convNome.trim()) {
        setErro('Informe nome (ex.: fardo) e quantas unidades vale')
        return
      }
      await criarConversaoItem(itemDetalheId, {
        nome: convNome.trim(),
        fator: Math.round(unidades * 1000),
      })
      setConvNome('')
      setOk('Unidade de compra adicionada')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha na conversão')
    }
  }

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
      setOk('XML importado — confira nomes parecidos e confirme')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha no XML')
    }
  }

  function lerArquivoXml(file: File | null) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setXml(String(reader.result || ''))
    }
    reader.readAsText(file)
  }

  const resumoCriticos = useMemo(() => {
    return itens
      .filter((i) => i.ativo && i.saldoAtual <= i.estoqueMinimo)
      .slice(0, 8)
  }, [itens])

  function rotuloSituacao(sit: ReturnType<typeof situacaoSaldo>) {
    if (sit === 'negativo') return 'Negativo'
    if (sit === 'baixo') return 'Abaixo do mínimo'
    if (sit === 'perto') return 'Quase acabando'
    return 'Em dia'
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

          <div className="estoque-resumo">
            <h3>Resumo dos produtos</h3>
            {itens.length === 0 ? (
              <p className="estoque-dica">Nenhum item cadastrado ainda.</p>
            ) : (
              <ul className="estoque-lista">
                {itens.slice(0, 12).map((i) => {
                  const sit = situacaoSaldo(i.saldoAtual, i.estoqueMinimo)
                  return (
                    <li key={i.id}>
                      <button
                        type="button"
                        className="estoque-resumo-item"
                        onClick={() => {
                          abrirEdicao(i)
                          ir('itens')
                        }}
                      >
                        <span>
                          <strong>{i.nome}</strong>
                          <small>
                            {formatarQuantidadeLegivel(
                              i.saldoAtual,
                              i.unidadeBase,
                              i.conversoes,
                            )}
                          </small>
                        </span>
                        <em className={`estoque-badge sit-${sit}`}>
                          {rotuloSituacao(sit)}
                        </em>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {resumoCriticos.length > 0 ? (
              <p className="estoque-dica">
                {resumoCriticos.length} item(ns) no mínimo ou abaixo — veja em{' '}
                <button
                  type="button"
                  className="estoque-link"
                  onClick={() => ir('itens')}
                >
                  Itens
                </button>
                .
              </p>
            ) : null}
          </div>

          <p className="estoque-dica" style={{ marginTop: '1rem' }}>
            <strong>Ficha técnica</strong> fica no{' '}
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
            : ao criar ou editar um produto, aba <strong>Ficha técnica</strong>{' '}
            (uma ficha por tamanho).
          </p>
        </section>
      ) : null}

      {aba === 'itens' ? (
        <section
          className={`estoque-itens-layout${itemEditando ? ' com-detalhe' : ''}`}
        >
          <div className="estoque-itens-col">
          <input
            className="estoque-busca"
            placeholder="Buscar por nome ou código de barras…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar item"
          />
          {itens.length === 0 ? (
            <p className="estoque-vazio">Nenhum item encontrado.</p>
          ) : (
            <ul className="estoque-itens">
              {itens.map((i) => {
                const sit = situacaoSaldo(i.saldoAtual, i.estoqueMinimo)
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      className={`estoque-item sit-${sit}${itemDetalheId === i.id ? ' ativo' : ''}`}
                      onClick={() => abrirEdicao(i)}
                    >
                      <span className="estoque-item-nome">
                        <strong>{i.nome}</strong>
                        <small>
                          {i.tipo} · {i.unidadeBase.toLowerCase()}
                          {i.custoMedioAtual <= 0 ? ' · sem custo' : ''}
                          {!i.ativo ? ' · inativo' : ''}
                        </small>
                      </span>
                      <span className="estoque-item-nums">
                        <b>
                          {formatarQuantidadeLegivel(
                            i.saldoAtual,
                            i.unidadeBase,
                            i.conversoes,
                          )}
                        </b>
                        <small>{formatarMicroEmReais(i.custoMedioAtual)}</small>
                      </span>
                      <em className={`estoque-badge sit-${sit}`}>
                        {rotuloSituacao(sit)}
                      </em>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          </div>

          {itemEditando ? (
            <div className="estoque-detalhe">
              <header className="estoque-detalhe-cab">
                <h3>Editar item</h3>
                <button
                  type="button"
                  className="estoque-btn"
                  onClick={() => setItemDetalheId(null)}
                >
                  Fechar
                </button>
              </header>

              <form className="estoque-form" onSubmit={salvarEdicao}>
                <label>
                  Nome
                  <input
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Categoria
                  <input
                    value={editCategoria}
                    onChange={(e) => setEditCategoria(e.target.value)}
                    placeholder="Ex.: Bebidas"
                  />
                </label>
                <label>
                  Código de barras (EAN)
                  <input
                    value={editEan}
                    onChange={(e) => setEditEan(e.target.value)}
                  />
                </label>
                <label>
                  Estoque mínimo (em{' '}
                  {itemEditando.unidadeBase === 'UN'
                    ? 'unidades'
                    : itemEditando.unidadeBase === 'G'
                      ? 'gramas'
                      : 'mililitros'}
                  )
                  <input
                    type="number"
                    step="0.001"
                    value={editMinimo}
                    onChange={(e) => setEditMinimo(e.target.value)}
                  />
                </label>
                <p className="estoque-dica">
                  <strong>Estoque mínimo</strong> = alerta quando o saldo fica
                  abaixo disso (na unidade de controle). Ex.: mínimo{' '}
                  <strong>5</strong> com unidade <strong>un</strong> → avisa se
                  tiver menos de 5 unidades.
                </p>
                <p className="estoque-dica">
                  <strong>Unidade de controle</strong>:{' '}
                  <strong>{itemEditando.unidadeBase}</strong> — é a “moeda” do
                  saldo deste item (
                  {itemEditando.unidadeBase === 'UN'
                    ? 'unidade = 1 peça/lata/garrafa'
                    : itemEditando.unidadeBase === 'G'
                      ? 'grama — use kg na tela quando for grande'
                      : 'mililitro — use L na tela quando for grande'}
                  ). Não muda depois da 1ª movimentação · Tipo:{' '}
                  <strong>{itemEditando.tipo}</strong>
                </p>
                <p className="estoque-dica">
                  Saldo atual:{' '}
                  <strong>
                    {formatarQuantidadeLegivel(
                      itemEditando.saldoAtual,
                      itemEditando.unidadeBase,
                      itemEditando.conversoes,
                    )}
                  </strong>
                </p>
                <label className="estoque-check">
                  <input
                    type="checkbox"
                    checked={editAtivo}
                    onChange={(e) => setEditAtivo(e.target.checked)}
                  />
                  Item ativo
                </label>
                <button type="submit" disabled={salvandoEdit}>
                  {salvandoEdit ? 'Salvando…' : 'Salvar alterações'}
                </button>
              </form>

              <form className="estoque-form" onSubmit={adicionarConversao}>
                <h4>Unidade de compra</h4>
                <p className="estoque-dica">
                  Ex.: fardo = 12 un → na tela aparece “3 fardos e 4 un”.
                </p>
                {(itemEditando.conversoes || []).length > 0 ? (
                  <ul className="estoque-lista">
                    {itemEditando.conversoes!.map((c) => (
                      <li key={c.id}>
                        {c.nome} = {c.fator / 1000} {itemEditando.unidadeBase.toLowerCase()}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <input
                  placeholder="Nome (fardo, caixa, peça…)"
                  value={convNome}
                  onChange={(e) => setConvNome(e.target.value)}
                  required
                />
                <label>
                  Quantas {itemEditando.unidadeBase.toLowerCase()} vale 1 unidade
                  <input
                    type="number"
                    step="0.001"
                    value={convFator}
                    onChange={(e) => setConvFator(e.target.value)}
                    required
                  />
                </label>
                <button type="submit">Adicionar unidade</button>
              </form>

              <div>
                <p className="estoque-dica">Usado no cardápio:</p>
                {usos.length === 0 ? (
                  <p className="estoque-dica">
                    Ainda não ligado. Catálogo → editar produto → Ficha técnica.
                  </p>
                ) : (
                  <ul className="estoque-lista">
                    {usos.map((u, idx) => (
                      <li key={idx}>
                        {u.tipo === 'produto'
                          ? `${u.categoriaNome || 'Catálogo'} · ${u.produtoNome}`
                          : u.tipo === 'adicional'
                            ? `Adicional · ${u.produtoNome || ''}`
                            : u.tipo}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="estoque-acoes-inline">
                <button
                  type="button"
                  className="estoque-acao"
                  onClick={() => {
                    setEntItemId(String(itemEditando.id))
                    ir('entrada')
                  }}
                >
                  Entrada neste item
                </button>
                <button
                  type="button"
                  className="estoque-acao"
                  onClick={() => {
                    setPerdaItemId(String(itemEditando.id))
                    ir('perda')
                  }}
                >
                  Lançar perda
                </button>
              </div>
            </div>
          ) : (
            <p className="estoque-dica estoque-dica-lista">
              Toque num item para alterar nome, mínimo, unidades de compra e
              ver onde ele entra no cardápio.
            </p>
          )}
        </section>
      ) : null}

      {aba === 'novo' ? (
        <form className="estoque-form estoque-folha" onSubmit={criarItem}>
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
          <label>
            Unidade de controle
            <select
              value={novoUnidade}
              onChange={(e) => setNovoUnidade(e.target.value)}
            >
              <option value="UN">un — peças / latas / garrafas</option>
              <option value="G">g — peso (queijo, carne…)</option>
              <option value="ML">ml — líquidos</option>
            </select>
          </label>
          <p className="estoque-dica">
            Entradas e o saldo usam essa unidade. Caixa/fardo é conversão
            depois (em Editar item), não aqui.
          </p>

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
                Estoque mínimo (alerta abaixo disso, em{' '}
                {novoUnidade === 'UN'
                  ? 'un'
                  : novoUnidade === 'G'
                    ? 'g'
                    : 'ml'}
                )
                <input
                  type="number"
                  step="0.001"
                  value={novoMinimo}
                  onChange={(e) => setNovoMinimo(e.target.value)}
                />
              </label>
              <label>
                Custo inicial (R$ /{' '}
                {novoUnidade === 'UN'
                  ? 'un'
                  : novoUnidade === 'G'
                    ? 'g'
                    : 'ml'}
                )
                <input
                  type="number"
                  step="0.01"
                  value={novoCusto}
                  onChange={(e) => setNovoCusto(e.target.value)}
                />
              </label>
              <label>
                Saldo inicial (em{' '}
                {novoUnidade === 'UN'
                  ? 'unidades'
                  : novoUnidade === 'G'
                    ? 'gramas'
                    : 'mililitros'}
                )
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
        <form className="estoque-form estoque-folha" onSubmit={enviarEntrada}>
          <h2>Entrada sem nota</h2>
          <p className="estoque-dica">
            A quantidade é na <strong>unidade de controle</strong> do item (un,
            g ou ml) — <strong>não</strong> em caixa/fardo. Ex.: item em{' '}
            <strong>un</strong> → digite <strong>24</strong> para 24 unidades;
            se for fardo de 12, digite 24 (dois fardos) ou cadastre a unidade de
            compra no item.
          </p>
          <select
            value={entItemId}
            onChange={(e) => setEntItemId(e.target.value)}
            required
          >
            <option value="">Escolha o item…</option>
            {itens.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nome} ·{' '}
                {formatarQuantidadeLegivel(
                  i.saldoAtual,
                  i.unidadeBase,
                  i.conversoes,
                )}
              </option>
            ))}
          </select>
          {(() => {
            const entItem = itens.find((i) => i.id === Number(entItemId))
            if (!entItem) return null
            const unTxt =
              entItem.unidadeBase === 'UN'
                ? 'unidades (peças)'
                : entItem.unidadeBase === 'G'
                  ? 'gramas'
                  : 'mililitros'
            return (
              <p className="estoque-dica">
                Item em <strong>{entItem.unidadeBase}</strong> — digite a
                quantidade em <strong>{unTxt}</strong>. Saldo agora:{' '}
                <strong>
                  {formatarQuantidadeLegivel(
                    entItem.saldoAtual,
                    entItem.unidadeBase,
                    entItem.conversoes,
                  )}
                </strong>
                .
              </p>
            )
          })()}
          <label>
            Quantidade (
            {itens.find((i) => i.id === Number(entItemId))?.unidadeBase === 'G'
              ? 'gramas'
              : itens.find((i) => i.id === Number(entItemId))?.unidadeBase ===
                  'ML'
                ? 'mililitros'
                : 'unidades'}
            )
            <input
              type="number"
              step="0.001"
              className="estoque-qtd-grande"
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
          <p className="estoque-dica">
            O sistema divide o valor total pela quantidade e atualiza o custo
            médio.
          </p>
          <button type="submit">Registrar entrada</button>
        </form>
      ) : null}

      {aba === 'perda' ? (
        <form className="estoque-form estoque-folha" onSubmit={enviarPerda}>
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
        nfeResultado ? (
          <ConferenciaNfe
            resultado={nfeResultado}
            onCancelar={() => setNfeResultado(null)}
            onConfirmado={() => {
              setNfeResultado(null)
              setXml('')
              setOk('Nota confirmada — estoque atualizado')
              void carregar()
              ir('itens')
            }}
          />
        ) : (
          <form className="estoque-form estoque-folha" onSubmit={enviarNfe}>
            <h2>Entrada por nota (XML)</h2>
            <p className="estoque-dica">
              Cole o XML ou anexe o arquivo. Depois a conferência sugere itens
              com nomes parecidos para você vincular ou criar.
            </p>
            <label>
              Arquivo XML
              <input
                type="file"
                accept=".xml,text/xml,application/xml"
                onChange={(e) =>
                  lerArquivoXml(e.target.files?.[0] ?? null)
                }
              />
            </label>
            <textarea
              rows={8}
              value={xml}
              onChange={(e) => setXml(e.target.value)}
              placeholder="Ou cole o XML da nota de compra aqui…"
              required
            />
            <button type="submit">Importar e conferir</button>
          </form>
        )
      ) : null}

      {aba === 'compras' ? (
        <section className="estoque-folha">
          <h2>Lista de compras</h2>
          <p className="estoque-dica">
            Quantidade já arredondada na unidade de compra (fardo, caixa, un).
          </p>
          <ul className="estoque-lista">
            {compras.length === 0 ? (
              <li className="estoque-vazio-inline">Nada abaixo do mínimo.</li>
            ) : null}
            {compras.map((i) => (
              <li key={i.id} className="estoque-compra">
                <div>
                  <strong>{i.nome}</strong>
                  <small>
                    saldo{' '}
                    {formatarQuantidadeLegivel(
                      i.saldoAtual,
                      i.unidadeBase,
                      i.conversoes,
                    )}
                  </small>
                </div>
                <em>
                  comprar {i.sugeridoCompra} {i.unidadeCompra}
                </em>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {aba === 'alertas' ? (
        <section className="estoque-folha">
          <h2>Alertas</h2>
          <ul className="estoque-lista">
            {alertas.length === 0 ? (
              <li className="estoque-vazio-inline">Nenhum alerta aberto.</li>
            ) : null}
            {alertas.map((a) => (
              <li key={a.id} className="estoque-alerta">
                <strong>{a.tipo}</strong>
                <span>{a.mensagem}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
