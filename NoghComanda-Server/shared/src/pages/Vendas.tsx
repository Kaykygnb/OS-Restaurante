/**
 * Vendas — abrir conta, enviar itens, pagar e fechar.
 * Consome /api/vendas + mesas + formas-pagamento + operação + cardápio.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { listarCategorias } from '../api/cardapio/categorias'
import type { CategoriaApi } from '../api/cardapio/categorias/tipos'
import { listarGruposExtras } from '../api/cardapio/grupos-extras'
import type { GrupoExtraApi } from '../api/cardapio/grupos-extras/tipos'
import { listarProdutos } from '../api/cardapio/produtos'
import type { ProdutoApi } from '../api/cardapio/produtos/tipos'
import {
  listarFormasPagamento,
  type FormaPagamentoApi,
} from '../api/formas-pagamento'
import { listarMesas, type MesaApi } from '../api/mesas'
import { buscarOperacao, type OperacaoApi } from '../api/operacao'
import { buscarSessao } from '../api/caixas'
import {
  abrirVenda,
  buscarVenda,
  cancelarItem,
  cancelarVenda,
  enviarPedido,
  fecharVenda,
  listarVendas,
  registrarPagamento,
  type AbrirVendaBody,
  type ItemPedidoBody,
  type TipoVendaApi,
  type VendaApi,
} from '../api/vendas'
import {
  consumirAbrirPdv,
  gravarTurnoOperador,
  lerTurnoOperador,
  limparTurnoOperador,
  turnoDeSessao,
  type TurnoOperador,
} from '../auth/turnoOperador'
import AbrirVenda, { canaisDe } from './vendas/AbrirVenda'
import DetalheVenda from './vendas/DetalheVenda'
import HistoricoVendas from './vendas/HistoricoVendas'
import ListaAbertas from './vendas/ListaAbertas'
import { formatarReais, mensagemErro } from './vendas/labels'
import './Vendas.css'

function vendaTemProdutoLocal(v: VendaApi) {
  return (v.pedidos ?? []).some(
    (p) =>
      p.status !== 'CANCELADO' &&
      (p.itens ?? []).some((i) => !i.cancelado),
  )
}

type Tela = 'lista' | 'abrir' | 'detalhe'
type AbaLista = 'abertas' | 'historico'

function IconeVenda({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

type AcaoConfirmacao =
  | { tipo: 'item'; pedidoId: number; itemId: number }
  | { tipo: 'venda' }

export type VendasCaps = {
  abrir?: boolean
  editar?: boolean
  pagar?: boolean
  cancelarItem?: boolean
  cancelarVenda?: boolean
}

type Props = {
  /** Aba PDV (app usuário): entra direto no caixa de duas colunas */
  inicioPdv?: boolean
  /** Administrativo: só consulta — sem nova venda / PDV */
  consulta?: boolean
  /** Permissões finas do operador (default: tudo liberado) */
  caps?: VendasCaps
}

export default function Vendas({
  inicioPdv = false,
  consulta = false,
  caps,
}: Props) {
  const podeAbrir = !consulta && caps?.abrir !== false
  const podeEditar = !consulta && caps?.editar !== false
  const podePagar = !consulta && caps?.pagar !== false
  const podeCancelarItem = !consulta && caps?.cancelarItem !== false
  const podeCancelarVenda = !consulta && caps?.cancelarVenda !== false
  const somenteLeitura =
    consulta || (!podeEditar && !podeAbrir && !podePagar)
  const [tela, setTela] = useState<Tela>('lista')
  const [emPdv, setEmPdv] = useState(inicioPdv)
  const [abertasPdv, setAbertasPdv] = useState<VendaApi[]>([])
  const pdvIniciado = useRef(false)
  const [abaLista, setAbaLista] = useState<AbaLista | null>('abertas')
  const [vendaId, setVendaId] = useState<number | null>(null)
  const [venda, setVenda] = useState<VendaApi | null>(null)
  const [lista, setLista] = useState<VendaApi[]>([])
  const [historico, setHistorico] = useState<VendaApi[]>([])
  const [filtroTipo, setFiltroTipo] = useState<TipoVendaApi | 'TODAS'>('TODAS')
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)

  const [operacao, setOperacao] = useState<OperacaoApi | null>(null)
  const [mesas, setMesas] = useState<MesaApi[]>([])
  const [formas, setFormas] = useState<FormaPagamentoApi[]>([])
  const [categorias, setCategorias] = useState<CategoriaApi[]>([])
  const [produtos, setProdutos] = useState<ProdutoApi[]>([])
  const [grupos, setGrupos] = useState<GrupoExtraApi[]>([])
  const [turno, setTurno] = useState<TurnoOperador | null>(() =>
    lerTurnoOperador(),
  )

  const [carregandoLista, setCarregandoLista] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  const [confirmacao, setConfirmacao] = useState<AcaoConfirmacao | null>(null)
  const [motivoCancelamento, setMotivoCancelamento] = useState('')

  const tiposDisponiveis = useMemo(
    () => (operacao ? canaisDe(operacao) : []),
    [operacao],
  )

  const sincronizarTurno = useCallback(async () => {
    const local = lerTurnoOperador()
    if (!local) {
      setTurno(null)
      return null
    }
    try {
      const s = await buscarSessao(local.sessaoId)
      if (s.status !== 'ABERTO') {
        limparTurnoOperador()
        setTurno(null)
        return null
      }
      const atualizado = turnoDeSessao(s)
      gravarTurnoOperador(atualizado)
      setTurno(atualizado)
      return atualizado
    } catch {
      limparTurnoOperador()
      setTurno(null)
      return null
    }
  }, [])

  const carregarBase = useCallback(async () => {
    const [op, ms, fp, cats, prods, grps] = await Promise.all([
      buscarOperacao(),
      listarMesas(),
      listarFormasPagamento(),
      listarCategorias(),
      listarProdutos(),
      listarGruposExtras(),
    ])
    setOperacao(op)
    setMesas(ms)
    setFormas(fp)
    setCategorias(cats)
    setProdutos(prods)
    setGrupos(grps)
    const turnoAtivo = await sincronizarTurno()
    return { op, turno: turnoAtivo }
  }, [sincronizarTurno])

  const carregarLista = useCallback(async () => {
    setCarregandoLista(true)
    try {
      const vendas = await listarVendas({
        tipo: filtroTipo === 'TODAS' ? undefined : filtroTipo,
      })
      setLista(vendas)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível listar vendas.'))
    } finally {
      setCarregandoLista(false)
    }
  }, [filtroTipo])

  const carregarHistorico = useCallback(async () => {
    setCarregandoHistorico(true)
    try {
      const vendas = await listarVendas({ todas: true })
      setHistorico(vendas)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar o histórico.'))
    } finally {
      setCarregandoHistorico(false)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      try {
        const base = await carregarBase()
        // Só no app do usuário. Admin (consulta) nunca entra em PDV operacional.
        if (consulta) return
        // Aba PDV, ou vindo de Caixas → “Abrir PDV”: duas colunas
        const abrirPdv = inicioPdv || consumirAbrirPdv()
        if (!abrirPdv || pdvIniciado.current) return
        pdvIniciado.current = true
        setEmPdv(true)
        if (!base.turno) {
          setErro('Abra o caixa antes de usar o PDV.')
          return
        }
        const abertas = await listarVendas({})
        setAbertasPdv(abertas)
        if (base.op.aceitaBalcao) {
          const v = await abrirVenda({ tipo: 'BALCAO' })
          setVenda(v)
          setVendaId(v.id)
          setTela('detalhe')
          setAviso('')
          return
        }
        if (abertas.length > 0) {
          const v = await buscarVenda(abertas[0].id)
          setVenda(v)
          setVendaId(v.id)
          setTela('detalhe')
          setAviso('')
          return
        }
        setTela('abrir')
      } catch (err) {
        setErro(mensagemErro(err, 'Falha ao carregar dados base.'))
      }
    })()
  }, [carregarBase, inicioPdv, consulta])

  useEffect(() => {
    if (tela !== 'lista' || !abaLista) return
    if (abaLista === 'abertas') void carregarLista()
    else void carregarHistorico()
  }, [tela, abaLista, carregarLista, carregarHistorico])

  const resumoAbertas = useMemo(() => {
    if (carregandoLista && lista.length === 0) {
      return 'Comandas que ainda não fecharam.'
    }
    if (lista.length === 0) return 'Nenhuma comanda aberta agora.'
    const resto = lista.reduce(
      (s, v) => s + (v.totais?.resto ?? v.totais?.total ?? 0),
      0,
    )
    const n = lista.length
    return `${n} ${n === 1 ? 'comanda' : 'comandas'} · ${formatarReais(resto)} ainda na casa.`
  }, [carregandoLista, lista])

  useEffect(() => {
    if (tela !== 'abrir') return
    void listarMesas()
      .then(setMesas)
      .catch(() => {
        /* mantém últimas mesas carregadas */
      })
  }, [tela])

  useEffect(() => {
    if (!confirmacao) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !enviando) setConfirmacao(null)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [confirmacao, enviando])

  async function irParaDetalhe(id: number) {
    setErro('')
    setAviso('')
    setEnviando(true)
    try {
      const v = await buscarVenda(id)
      setVenda(v)
      setVendaId(id)
      setTela('detalhe')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível abrir a venda.'))
    } finally {
      setEnviando(false)
    }
  }

  async function confirmarAbrir(body: AbrirVendaBody) {
    setErro('')
    setEnviando(true)
    try {
      const v = await abrirVenda(body)
      setVenda(v)
      setVendaId(v.id)
      setTela('detalhe')
      setAviso(
        `Venda ${v.codigo} aberta — lance e envie produtos (sem rascunho na lista).`,
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível abrir a venda.'))
    } finally {
      setEnviando(false)
    }
  }

  async function handleEnviarPedido(itens: ItemPedidoBody[]): Promise<boolean> {
    if (vendaId == null) return false
    setErro('')
    setEnviando(true)
    try {
      const r = await enviarPedido(vendaId, { itens })
      setVenda(r.venda)
      const imp = r.impressao
      const avisos = imp?.avisos?.filter(Boolean) ?? []
      if (imp?.status === 'OK') {
        setAviso(`Pedido ${r.pedido.codigo} enviado e impresso.`)
      } else if (imp?.status === 'PARCIAL') {
        setAviso(
          `Pedido ${r.pedido.codigo} enviado — impressão parcial. ${avisos.join(' · ')}`,
        )
      } else if (imp?.status === 'ERRO') {
        setErro(
          `Pedido ${r.pedido.codigo} enviado, mas a impressão falhou: ${avisos.join(' · ') || 'sem detalhe'}`,
        )
        setAviso(`Pedido ${r.pedido.codigo} enviado.`)
      } else {
        setAviso(
          `Pedido ${r.pedido.codigo} enviado.${
            avisos.length ? ` ${avisos.join(' · ')}` : ''
          }`,
        )
      }
      return true
    } catch (err) {
      setErro(mensagemErro(err, 'Falha ao enviar pedido.'))
      return false
    } finally {
      setEnviando(false)
    }
  }

  function pedirCancelarItem(pedidoId: number, itemId: number) {
    setMotivoCancelamento('')
    setConfirmacao({ tipo: 'item', pedidoId, itemId })
  }

  function pedirCancelarVenda() {
    setMotivoCancelamento('')
    setConfirmacao({ tipo: 'venda' })
  }

  async function executarConfirmacao() {
    if (!confirmacao || vendaId == null) return
    setEnviando(true)
    setErro('')
    try {
      if (confirmacao.tipo === 'item') {
        const v = await cancelarItem(
          vendaId,
          confirmacao.pedidoId,
          confirmacao.itemId,
        )
        setVenda(v)
        setAviso('Item cancelado.')
      } else {
        const v = await cancelarVenda(
          vendaId,
          motivoCancelamento.trim() || undefined,
        )
        setVenda(v)
        setAviso(`Venda ${v.codigo} cancelada.`)
      }
      setConfirmacao(null)
    } catch (err) {
      setErro(
        mensagemErro(
          err,
          confirmacao.tipo === 'item'
            ? 'Falha ao cancelar item.'
            : 'Não foi possível cancelar.',
        ),
      )
    } finally {
      setEnviando(false)
    }
  }

  async function handlePagar(body: {
    formaPagamentoId: number
    valorCentavos: number
    valorRecebidoCentavos?: number
  }) {
    if (vendaId == null) return
    const turnoAtivo = turno ?? (await sincronizarTurno())
    if (!turnoAtivo) {
      setErro('Abra um caixa (turno do operador) antes de receber pagamento.')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      const v = await registrarPagamento(vendaId, {
        ...body,
        caixaSessaoId: turnoAtivo.sessaoId,
      })
      setVenda(v)
      setAviso(
        v.totais.resto === 0
          ? 'Quitado. Pode fechar a venda.'
          : `Pagamento registrado. Resta ${formatarReais(v.totais.resto)}.`,
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Falha no pagamento.'))
    } finally {
      setEnviando(false)
    }
  }

  async function handleFechar() {
    if (vendaId == null) return
    setEnviando(true)
    setErro('')
    try {
      const v = await fecharVenda(vendaId)
      setAbertasPdv((lista) => lista.filter((item) => item.id !== v.id))
      if (emPdv && operacao?.aceitaBalcao) {
        const livre = await abrirVenda({ tipo: 'BALCAO' })
        setVenda(livre)
        setVendaId(livre.id)
        setTela('detalhe')
        setAviso('')
      } else {
        setVenda(v)
        setAviso(`Venda ${v.codigo} fechada.`)
      }
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível fechar.'))
    } finally {
      setEnviando(false)
    }
  }

  async function trocarVendaPdv(id: number) {
    if (id === vendaId || enviando) return
    const atual = venda
    setEnviando(true)
    setErro('')
    try {
      if (
        atual &&
        atual.status === 'ABERTA' &&
        !vendaTemProdutoLocal(atual)
      ) {
        await cancelarVenda(atual.id, 'Sem itens')
      } else if (atual && vendaTemProdutoLocal(atual)) {
        setAbertasPdv((lista) =>
          lista.some((item) => item.id === atual.id) ? lista : [atual, ...lista],
        )
      }
      const v = await buscarVenda(id)
      setVenda(v)
      setVendaId(v.id)
      setTela('detalhe')
      setAviso('')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível abrir essa venda.'))
    } finally {
      setEnviando(false)
    }
  }

  async function novoBalcaoPdv() {
    if (enviando) return
    const atual = venda
    if (
      atual &&
      atual.tipo === 'BALCAO' &&
      atual.status === 'ABERTA' &&
      !vendaTemProdutoLocal(atual)
    ) {
      setAviso('')
      return
    }
    setEnviando(true)
    setErro('')
    try {
      if (atual && vendaTemProdutoLocal(atual)) {
        setAbertasPdv((lista) =>
          lista.some((item) => item.id === atual.id) ? lista : [atual, ...lista],
        )
      }
      const v = await abrirVenda({ tipo: 'BALCAO' })
      setVenda(v)
      setVendaId(v.id)
      setTela('detalhe')
      setAviso('')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível abrir o balcão.'))
    } finally {
      setEnviando(false)
    }
  }

  const shellClass = [
    'vendas-shell',
    tela !== 'lista' ? 'vendas-em-fluxo' : '',
    consulta && tela === 'detalhe' ? 'vendas-consulta-detalhe' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={shellClass}>
      <div className="vendas-page">
        {tela === 'lista' || tela === 'abrir' ? (
          <header className="vendas-topo">
            <div>
              <h1>{consulta ? 'Vendas' : 'Vendas'}</h1>
              <p>
                {consulta
                  ? 'O que ainda está na casa e o que já saiu. Lançar pedido fica no app do operador.'
                  : turno
                    ? `Turno ${turno.caixaNome} · ${turno.usuarioNome}`
                    : 'Abra um caixa em Caixas e use Abrir PDV para lançar.'}
              </p>
            </div>
            {tela === 'lista' ? (
              <div className="vendas-topo-acoes">
                {abaLista === 'abertas' ? (
                  <button
                    type="button"
                    className="vendas-btn"
                    onClick={() => void carregarLista()}
                    disabled={carregandoLista}
                  >
                    Atualizar
                  </button>
                ) : null}
                {podeAbrir ? (
                  <button
                    type="button"
                    className="vendas-btn primario"
                    onClick={() => {
                      if (!turno) {
                        setErro(
                          'Abra um caixa em Caixas e use “Abrir PDV”. O turno fica no operador.',
                        )
                        return
                      }
                      setErro('')
                      setAviso('')
                      setTela('abrir')
                    }}
                    disabled={!operacao}
                  >
                    Nova venda
                  </button>
                ) : null}
              </div>
            ) : null}
          </header>
        ) : null}

        {tela === 'lista' && !consulta && !turno ? (
          <p className="vendas-turno aviso" role="status">
            Nenhum turno vinculado. Em <strong>Caixas</strong>, abra o caixa do
            operador e clique em <strong>Abrir PDV</strong>.
          </p>
        ) : null}

        {erro ? (
          <p className="vendas-erro" role="alert">
            {erro}
          </p>
        ) : null}
        {aviso && tela !== 'detalhe' ? (
          <p className="vendas-aviso">{aviso}</p>
        ) : null}

        {tela === 'lista' && consulta ? (
          <div className="vendas-blocos">
            <section
              className={`vendas-bloco${abaLista === 'abertas' ? ' aberto' : ''}`}
            >
              <button
                type="button"
                className="vendas-bloco-cab"
                aria-expanded={abaLista === 'abertas'}
                onClick={() =>
                  setAbaLista((atual) =>
                    atual === 'abertas' ? null : 'abertas',
                  )
                }
              >
                <span className="vendas-bloco-icone">
                  <IconeVenda>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h10" />
                  </IconeVenda>
                </span>
                <span className="vendas-bloco-txt">
                  <strong>Na casa agora</strong>
                  <span>{resumoAbertas}</span>
                </span>
                <span className="vendas-bloco-seta" aria-hidden="true">
                  {abaLista === 'abertas' ? '−' : '+'}
                </span>
              </button>
              {abaLista === 'abertas' ? (
                <div className="vendas-bloco-painel">
                  <ListaAbertas
                    vendas={lista}
                    filtroTipo={filtroTipo}
                    tiposDisponiveis={tiposDisponiveis}
                    carregando={carregandoLista}
                    somenteLeitura
                    recolherCanal
                    onFiltro={setFiltroTipo}
                    onAbrir={(id) => void irParaDetalhe(id)}
                  />
                </div>
              ) : null}
            </section>

            <section
              className={`vendas-bloco${abaLista === 'historico' ? ' aberto' : ''}`}
            >
              <button
                type="button"
                className="vendas-bloco-cab"
                aria-expanded={abaLista === 'historico'}
                onClick={() =>
                  setAbaLista((atual) =>
                    atual === 'historico' ? null : 'historico',
                  )
                }
              >
                <span className="vendas-bloco-icone">
                  <IconeVenda>
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v4l3 2" />
                  </IconeVenda>
                </span>
                <span className="vendas-bloco-txt">
                  <strong>O que já saiu</strong>
                  <span>
                    Fechadas e canceladas. Começa em hoje — outro dia fica
                    recolhido.
                  </span>
                </span>
                <span className="vendas-bloco-seta" aria-hidden="true">
                  {abaLista === 'historico' ? '−' : '+'}
                </span>
              </button>
              {abaLista === 'historico' ? (
                <div className="vendas-bloco-painel">
                  <HistoricoVendas
                    vendas={historico}
                    carregando={carregandoHistorico}
                    recolherFiltros
                    onAbrir={(id) => void irParaDetalhe(id)}
                    onAtualizar={() => void carregarHistorico()}
                  />
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {tela === 'lista' && !consulta ? (
          <>
            <div className="vendas-abas" role="tablist" aria-label="Visão de vendas">
              <button
                type="button"
                role="tab"
                aria-selected={abaLista === 'abertas'}
                className={`vendas-aba${abaLista === 'abertas' ? ' ativa' : ''}`}
                onClick={() => setAbaLista('abertas')}
              >
                Abertas
                {!carregandoLista && lista.length > 0 ? (
                  <span className="vendas-aba-count">{lista.length}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaLista === 'historico'}
                className={`vendas-aba${abaLista === 'historico' ? ' ativa' : ''}`}
                onClick={() => setAbaLista('historico')}
              >
                Histórico
              </button>
            </div>
            {abaLista === 'abertas' ? (
              <ListaAbertas
                vendas={lista}
                filtroTipo={filtroTipo}
                tiposDisponiveis={tiposDisponiveis}
                carregando={carregandoLista}
                onFiltro={setFiltroTipo}
                onAbrir={(id) => void irParaDetalhe(id)}
              />
            ) : abaLista === 'historico' ? (
              <HistoricoVendas
                vendas={historico}
                carregando={carregandoHistorico}
                onAbrir={(id) => void irParaDetalhe(id)}
                onAtualizar={() => void carregarHistorico()}
              />
            ) : null}
          </>
        ) : null}

        {tela === 'abrir' && operacao && podeAbrir ? (
          <AbrirVenda
            operacao={operacao}
            mesas={mesas}
            enviando={enviando}
            onCancelar={() => setTela('lista')}
            onConfirmar={(body) => void confirmarAbrir(body)}
          />
        ) : null}

        {tela === 'detalhe' && venda ? (
          <DetalheVenda
            venda={venda}
            categorias={categorias}
            produtos={produtos}
            grupos={grupos}
            formas={formas}
            enviando={enviando}
            somenteLeitura={somenteLeitura || !podeEditar}
            podePagar={podePagar}
            podeCancelarItem={podeCancelarItem}
            podeCancelarVenda={podeCancelarVenda}
            emPdv={emPdv}
            abertas={abertasPdv}
            podeNovoBalcao={operacao?.aceitaBalcao === true}
            onTrocarVenda={(id) => void trocarVendaPdv(id)}
            onNovoBalcao={() => void novoBalcaoPdv()}
            onVoltar={() => {
              const atual = venda
              setTela('lista')
              setVenda(null)
              setVendaId(null)
              if (consulta) return
              // Sem rascunho: se saiu sem produto, cancela a venda vazia.
              if (
                atual &&
                atual.status === 'ABERTA' &&
                !vendaTemProdutoLocal(atual)
              ) {
                void cancelarVenda(atual.id, 'Sem itens').finally(() => {
                  void carregarLista()
                })
              }
            }}
            onEnviarPedido={(itens) => handleEnviarPedido(itens)}
            onCancelarItem={pedirCancelarItem}
            onPagar={(body) => void handlePagar(body)}
            onFecharVenda={() => void handleFechar()}
            onCancelarVenda={pedirCancelarVenda}
          />
        ) : null}

        {confirmacao ? (
          <div
            className="vendas-modal-overlay"
            role="dialog"
            aria-modal="true"
            onClick={() => {
              if (!enviando) setConfirmacao(null)
            }}
          >
            <div
              className="vendas-modal vendas-modal-compacto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="vendas-modal-cabeca">
                <div>
                  <h3>
                    {confirmacao.tipo === 'item'
                      ? 'Cancelar item?'
                      : 'Cancelar venda?'}
                  </h3>
                  <p className="sub">
                    {confirmacao.tipo === 'item'
                      ? 'O item será marcado como cancelado na conta.'
                      : 'A venda será encerrada como cancelada.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="vendas-modal-fechar"
                  aria-label="Fechar"
                  disabled={enviando}
                  onClick={() => setConfirmacao(null)}
                >
                  ✕
                </button>
              </div>

              {confirmacao.tipo === 'venda' ? (
                <div className="vendas-modal-corpo">
                  <div className="vendas-campo">
                    <label htmlFor="venda-cancelar-motivo">
                      Motivo (opcional)
                    </label>
                    <input
                      id="venda-cancelar-motivo"
                      value={motivoCancelamento}
                      onChange={(e) => setMotivoCancelamento(e.target.value)}
                      placeholder="Ex.: desistência, erro de lançamento…"
                      disabled={enviando}
                    />
                  </div>
                </div>
              ) : null}

              <div className="vendas-modal-rodape">
                <button
                  type="button"
                  className="vendas-btn"
                  disabled={enviando}
                  onClick={() => setConfirmacao(null)}
                >
                  Voltar
                </button>
                <button
                  type="button"
                  className="vendas-btn perigo-solido"
                  disabled={enviando}
                  onClick={() => void executarConfirmacao()}
                >
                  {enviando
                    ? 'Cancelando…'
                    : confirmacao.tipo === 'item'
                      ? 'Confirmar cancelamento'
                      : 'Cancelar venda'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
