import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ApiError } from '../api/http'
import {
  abrirCaixa,
  buscarSessao,
  criarCaixa,
  fecharSessao,
  listarCaixas,
  listarSessoes,
  registrarMovimento,
  type CaixaApi,
  type CaixaSessaoApi,
  type FormaParaContar,
} from '../api/caixas'
import { listarUsuarios, type UsuarioApi } from '../api/usuarios'
import {
  gravarTurnoOperador,
  limparTurnoOperador,
  marcarAbrirPdv,
  turnoDeSessao,
} from '../auth/turnoOperador'
import './Caixas.css'

type Aba = 'ativos' | 'historico'
type MovTipo = 'SANGRIA' | 'SUPRIMENTO' | 'DESPESA'

function formatarPreco(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function parsePreco(texto: string) {
  const limpo = texto.trim().replace(/[^\d,.-]/g, '')
  if (!limpo) return NaN
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.')
  return Math.round(Number(normalizado) * 100)
}

function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

function rotuloMov(tipo: MovTipo) {
  if (tipo === 'SANGRIA') return 'Sangria'
  if (tipo === 'SUPRIMENTO') return 'Suprimento'
  return 'Despesa'
}

function formatarDataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type Props = {
  onIr?: (pagina: string) => void
  /** Client operador: amarra abrir/fechar/movimento ao próprio usuário */
  operadorLogado?: UsuarioApi | null
  /**
   * admin = painel (vê tudo, sem Abrir PDV operacional)
   * operador = app usuário (só o próprio turno / terminais livres)
   */
  modoPainel?: 'admin' | 'operador'
}

export default function Caixas({
  onIr,
  operadorLogado = null,
  modoPainel = 'operador',
}: Props) {
  const [aba, setAba] = useState<Aba>('ativos')
  const [caixas, setCaixas] = useState<CaixaApi[]>([])
  const [sessoesFechadas, setSessoesFechadas] = useState<CaixaSessaoApi[]>([])
  const [usuarios, setUsuarios] = useState<UsuarioApi[]>([])
  const [sessao, setSessao] = useState<CaixaSessaoApi | null>(null)
  const [caixaSelecionado, setCaixaSelecionado] = useState<CaixaApi | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const [modalCriar, setModalCriar] = useState(false)
  const [nomeNovoCaixa, setNomeNovoCaixa] = useState('')
  const [criando, setCriando] = useState(false)

  const [modalAbrir, setModalAbrir] = useState<CaixaApi | null>(null)
  const [usuarioAbrirId, setUsuarioAbrirId] = useState('')
  const [fundoTexto, setFundoTexto] = useState('0,00')
  const [obsAbertura, setObsAbertura] = useState('')
  const [abrindo, setAbrindo] = useState(false)

  const [modalMov, setModalMov] = useState<MovTipo | null>(null)
  const [usuarioMovId, setUsuarioMovId] = useState('')
  const [movValor, setMovValor] = useState('')
  const [movMotivo, setMovMotivo] = useState('')
  const [movSalvando, setMovSalvando] = useState(false)

  const [fechando, setFechando] = useState(false)
  const [usuarioFecharId, setUsuarioFecharId] = useState('')
  const [contagens, setContagens] = useState<Record<string, string>>({})
  const [formasCegas, setFormasCegas] = useState<FormaParaContar[]>([])
  const [resultadoFechamento, setResultadoFechamento] =
    useState<CaixaSessaoApi | null>(null)

  const modoOperador = modoPainel === 'operador' || Boolean(operadorLogado)
  const ehAdmin = modoPainel === 'admin'
  const podeVerTodos =
    ehAdmin ||
    !modoOperador ||
    Boolean(operadorLogado?.permissoes?.includes('caixa.ver_admin'))

  const usuariosAtivos = useMemo(
    () => usuarios.filter((u) => u.status),
    [usuarios],
  )

  const caixasVisiveis = useMemo(() => {
    if (podeVerTodos) return caixas
    if (!operadorLogado) return caixas
    return caixas.filter(
      (c) =>
        !c.sessaoAberta ||
        c.sessaoAberta.abertoPorUsuarioId === operadorLogado.id,
    )
  }, [caixas, podeVerTodos, operadorLogado])

  useEffect(() => {
    if (!operadorLogado) return
    const id = String(operadorLogado.id)
    setUsuarioAbrirId(id)
    setUsuarioMovId(id)
    setUsuarioFecharId(id)
  }, [operadorLogado])

  const carregarCaixas = useCallback(async () => {
    const lista = await listarCaixas()
    setCaixas(lista)
    return lista
  }, [])

  const carregarHistorico = useCallback(async () => {
    const lista = await listarSessoes({
      status: 'FECHADO',
      limite: 40,
      usuarioId:
        !podeVerTodos && operadorLogado ? operadorLogado.id : undefined,
    })
    setSessoesFechadas(lista)
  }, [podeVerTodos, operadorLogado])

  const carregarSessao = useCallback(async (sessaoId: number, cego = false) => {
    const s = await buscarSessao(sessaoId, { cego })
    setSessao(s)
    return s
  }, [])

  const bootstrap = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [listaCaixas, listaUsuarios] = await Promise.all([
        carregarCaixas(),
        listarUsuarios(),
        carregarHistorico(),
      ])
      setUsuarios(listaUsuarios)
      const primeiroAtivo = listaUsuarios.find((u) => u.status)
      const idPadrao = primeiroAtivo ? String(primeiroAtivo.id) : ''
      setUsuarioAbrirId(idPadrao)
      setUsuarioMovId(idPadrao)
      setUsuarioFecharId(idPadrao)

      const comSessao = listaCaixas.find((c) => c.sessaoAberta)
      if (comSessao?.sessaoAberta) {
        const cx = comSessao
        setCaixaSelecionado(cx)
        await carregarSessao(comSessao.sessaoAberta.id)
      }
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar os caixas.'))
    } finally {
      setCarregando(false)
    }
  }, [carregarCaixas, carregarHistorico, carregarSessao])

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  async function selecionarCaixa(c: CaixaApi) {
    setCaixaSelecionado(c)
    setFechando(false)
    setResultadoFechamento(null)
    setErro('')
    if (c.sessaoAberta) {
      try {
        await carregarSessao(c.sessaoAberta.id)
      } catch (err) {
        setSessao(null)
        setErro(mensagemErro(err, 'Não foi possível carregar a sessão.'))
      }
    } else {
      setSessao(null)
    }
  }

  async function confirmarCriar(e: FormEvent) {
    e.preventDefault()
    const nome = nomeNovoCaixa.trim()
    if (!nome || criando) return
    setCriando(true)
    setErro('')
    try {
      await criarCaixa({ nome })
      setModalCriar(false)
      setNomeNovoCaixa('')
      await carregarCaixas()
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível criar o terminal.'))
    } finally {
      setCriando(false)
    }
  }

  async function confirmarAbrir(e: FormEvent) {
    e.preventDefault()
    if (!modalAbrir || abrindo) return
    const usuarioId = Number(usuarioAbrirId)
    const fundo = parsePreco(fundoTexto)
    if (!Number.isFinite(usuarioId)) {
      setErro('Selecione o operador.')
      return
    }
    if (!Number.isFinite(fundo) || fundo < 0) {
      setErro('Fundo de caixa inválido.')
      return
    }
    setAbrindo(true)
    setErro('')
    try {
      const s = await abrirCaixa(modalAbrir.id, {
        usuarioId,
        fundoAberturaCentavos: fundo,
        observacao: obsAbertura.trim() || null,
      })
      setModalAbrir(null)
      setFundoTexto('0,00')
      setObsAbertura('')
      setCaixaSelecionado(modalAbrir)
      setSessao(s)
      gravarTurnoOperador(turnoDeSessao(s))
      await carregarCaixas()
      // Turno do operador → aba PDV (duas colunas)
      marcarAbrirPdv()
      onIr?.('pdv')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível abrir o caixa.'))
    } finally {
      setAbrindo(false)
    }
  }

  async function salvarMovimento(e: FormEvent) {
    e.preventDefault()
    if (!sessao || !modalMov || movSalvando) return
    const usuarioId = Number(usuarioMovId)
    const valor = parsePreco(movValor)
    if (!Number.isFinite(usuarioId)) {
      setErro('Selecione o operador.')
      return
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      setErro('Informe um valor válido.')
      return
    }
    setMovSalvando(true)
    setErro('')
    try {
      const s = await registrarMovimento(sessao.id, {
        tipo: modalMov,
        valorCentavos: valor,
        motivo: movMotivo.trim() || null,
        usuarioId,
      })
      setSessao(s)
      setModalMov(null)
      setMovValor('')
      setMovMotivo('')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível registrar o movimento.'))
    } finally {
      setMovSalvando(false)
    }
  }

  async function iniciarFechamento() {
    if (!sessao) return
    setErro('')
    try {
      const s = await buscarSessao(sessao.id, { cego: true })
      setSessao(s)
      const formas = s.resumo.formasParaContar ?? [
        { rotulo: 'DINHEIRO', nome: 'Dinheiro (gaveta)', formaPagamentoId: null },
      ]
      setFormasCegas(formas)
      const inicial: Record<string, string> = {}
      for (const f of formas) inicial[f.rotulo] = ''
      setContagens(inicial)
      setFechando(true)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível iniciar o fechamento.'))
    }
  }

  async function confirmarFechamento(e: FormEvent) {
    e.preventDefault()
    if (!sessao) return
    const usuarioId = Number(usuarioFecharId)
    if (!Number.isFinite(usuarioId)) {
      setErro('Selecione quem está fechando o caixa.')
      return
    }
    let lista
    try {
      lista = formasCegas.map((f) => {
        const informado = parsePreco(contagens[f.rotulo] ?? '0')
        if (!Number.isFinite(informado) || informado < 0) {
          throw new Error(`Valor inválido em ${f.nome}`)
        }
        return {
          rotulo: f.rotulo,
          formaPagamentoId: f.formaPagamentoId,
          valorInformadoCentavos: informado,
        }
      })
    } catch (err) {
      setErro(mensagemErro(err, 'Contagem inválida.'))
      return
    }
    setMovSalvando(true)
    setErro('')
    try {
      const fechada = await fecharSessao(sessao.id, {
        usuarioId,
        contagens: lista,
      })
      limparTurnoOperador()
      setResultadoFechamento(fechada)
      setSessao(null)
      setFechando(false)
      setCaixaSelecionado(null)
      await Promise.all([carregarCaixas(), carregarHistorico()])
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível fechar o caixa.'))
    } finally {
      setMovSalvando(false)
    }
  }

  const movimentos = sessao?.resumo.movimentos ?? []

  function painelDetalhe() {
    if (resultadoFechamento) {
      return (
        <div className="cxs-detalhe">
          <h2>Conferência — {resultadoFechamento.caixaNome}</h2>
          <p className="cxs-detalhe-sub">Caixa fechado com sucesso</p>
          <div className="cxs-conf-lista">
            {(resultadoFechamento.conferencia ?? []).map((c) => (
              <article
                key={c.id}
                className={`cxs-conf-card${c.diferencaCentavos !== 0 ? ' dif' : ''}`}
              >
                <strong>{c.formaPagamentoNome ?? c.rotulo}</strong>
                <div className="cxs-conf-grid">
                  <span>
                    Informado
                    <b>{formatarPreco(c.valorInformadoCentavos)}</b>
                  </span>
                  <span>
                    Sistema
                    <b>{formatarPreco(c.valorSistemaCentavos)}</b>
                  </span>
                  <span>
                    Diferença
                    <b className={c.diferencaCentavos === 0 ? 'ok' : 'warn'}>
                      {formatarPreco(c.diferencaCentavos)}
                    </b>
                  </span>
                </div>
              </article>
            ))}
          </div>
          <button
            type="button"
            className="cxs-btn primario"
            onClick={() => setResultadoFechamento(null)}
          >
            Fechar resumo
          </button>
        </div>
      )
    }

    if (!caixaSelecionado) {
      return (
        <div className="cxs-vazio">
          Selecione um terminal para ver detalhes ou abrir o turno.
        </div>
      )
    }

    if (!caixaSelecionado.sessaoAberta || !sessao || sessao.status !== 'ABERTO') {
      return (
        <div className="cxs-detalhe">
          <h2>{caixaSelecionado.nome}</h2>
          <p className="cxs-detalhe-sub">Terminal livre — nenhum turno aberto.</p>
          <button
            type="button"
            className="cxs-btn primario"
            style={{ width: '100%' }}
            onClick={() => {
              setModalAbrir(caixaSelecionado)
              setFundoTexto('0,00')
              setObsAbertura('')
              setErro('')
            }}
          >
            Abrir caixa
          </button>
        </div>
      )
    }

    if (fechando) {
      return (
        <form className="cxs-detalhe" onSubmit={(e) => void confirmarFechamento(e)}>
          <h2>Conferência cega</h2>
          <p className="cxs-detalhe-sub">
            Conte e informe os valores. O sistema mostra o esperado após
            confirmar.
          </p>
          <label className="cxs-fld">
            <span>Fechado por</span>
            {modoOperador && operadorLogado ? (
              <input value={operadorLogado.nome} disabled readOnly />
            ) : (
              <select
                value={usuarioFecharId}
                onChange={(e) => setUsuarioFecharId(e.target.value)}
                required
              >
                <option value="">Selecione…</option>
                {usuariosAtivos.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </select>
            )}
          </label>
          {formasCegas.map((f) => (
            <label key={f.rotulo} className="cxs-fld">
              <span>{f.nome}</span>
              <input
                value={contagens[f.rotulo] ?? ''}
                onChange={(e) =>
                  setContagens((c) => ({ ...c, [f.rotulo]: e.target.value }))
                }
                inputMode="decimal"
                placeholder="0,00"
                required
              />
            </label>
          ))}
          <div className="cxs-form-acoes">
            <button
              type="button"
              className="cxs-btn"
              onClick={() => setFechando(false)}
              disabled={movSalvando}
            >
              Voltar
            </button>
            <button
              type="submit"
              className="cxs-btn primario"
              disabled={movSalvando}
            >
              {movSalvando ? 'Fechando…' : 'Confirmar fechamento'}
            </button>
          </div>
        </form>
      )
    }

    return (
      <div className="cxs-detalhe">
        <h2>{sessao.caixaNome ?? caixaSelecionado.nome}</h2>
        <p className="cxs-detalhe-sub">
          Aberto por {sessao.abertoPorNome ?? '—'} ·{' '}
          {formatarDataHora(sessao.abertoEm)} · fundo{' '}
          {formatarPreco(sessao.fundoAberturaCentavos)}
        </p>

        <div className="cxs-stats">
          <div className="cxs-stat">
            <span>Vendas</span>
            <strong>{formatarPreco(sessao.resumo.totalVendasCentavos)}</strong>
            <em>{sessao.resumo.qtdPagamentos} pagamentos</em>
          </div>
          <div className="cxs-stat">
            <span>Sangrias</span>
            <strong>{formatarPreco(sessao.resumo.sangriasCentavos)}</strong>
          </div>
          <div className="cxs-stat">
            <span>Despesas</span>
            <strong>{formatarPreco(sessao.resumo.despesasCentavos)}</strong>
          </div>
          <div className="cxs-stat">
            <span>Suprimentos</span>
            <strong>{formatarPreco(sessao.resumo.suprimentosCentavos)}</strong>
          </div>
        </div>

        <div className="cxs-acoes-grid">
          {ehAdmin ? (
            <>
              <p className="cxs-detalhe-sub" style={{ gridColumn: '1 / -1' }}>
                Painel administrativo: consulta dos totais reais. Sangria,
                suprimento e PDV ficam no app do usuário. Aqui só é permitido
                forçar o fechamento se necessário.
              </p>
              <button
                type="button"
                className="cxs-acao perigo"
                onClick={() => void iniciarFechamento()}
              >
                <strong>Forçar fechamento</strong>
                <span>Conferência cega · turno de qualquer operador</span>
              </button>
            </>
          ) : (
            <>
              {(sessao.abertoPorUsuarioId === operadorLogado?.id ||
                podeVerTodos) && (
                <button
                  type="button"
                  className="cxs-acao destaque"
                  onClick={() => {
                    gravarTurnoOperador(turnoDeSessao(sessao))
                    marcarAbrirPdv()
                    onIr?.('pdv')
                  }}
                >
                  <strong>Abrir PDV</strong>
                  <span>Cardápio à esquerda · conta e pagamento à direita</span>
                </button>
              )}
              <button
                type="button"
                className="cxs-acao"
                onClick={() => {
                  setModalMov('SANGRIA')
                  setMovValor('')
                  setMovMotivo('')
                }}
              >
                <strong>Sangria</strong>
                <span>Retirar dinheiro</span>
              </button>
              <button
                type="button"
                className="cxs-acao"
                onClick={() => {
                  setModalMov('SUPRIMENTO')
                  setMovValor('')
                  setMovMotivo('')
                }}
              >
                <strong>Suprimento</strong>
                <span>Reforçar gaveta</span>
              </button>
              <button
                type="button"
                className="cxs-acao"
                onClick={() => {
                  setModalMov('DESPESA')
                  setMovValor('')
                  setMovMotivo('')
                }}
              >
                <strong>Despesa</strong>
                <span>Pagar pelo caixa</span>
              </button>
              <button
                type="button"
                className="cxs-acao perigo"
                onClick={() => void iniciarFechamento()}
              >
                <strong>Fechar caixa</strong>
                <span>Conferência cega</span>
              </button>
            </>
          )}
        </div>

        <div className="cxs-movs">
          <h3>Movimentos do turno</h3>
          {!movimentos.length ? (
            <p className="cxs-detalhe-sub">Nenhum movimento registrado.</p>
          ) : (
            <ul>
              {movimentos.map((m) => (
                <li key={m.id}>
                  <div>
                    <strong>{rotuloMov(m.tipo)}</strong>
                    <span className="cxs-card-meta">
                      {m.motivo || m.usuarioNome || '—'}
                    </span>
                  </div>
                  <b>{formatarPreco(m.valorCentavos)}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="cxs-shell">
      <section className="cxs-page">
        <header className="cxs-topo">
          <div>
            <h1>Caixas</h1>
            <p>
              {ehAdmin
                ? 'Consulta de terminais e turnos com totais reais. Operação do dia a dia fica no app do usuário.'
                : 'Gerencie terminais, turnos, sangrias e fechamento com conferência cega.'}
            </p>
          </div>
          {ehAdmin || !modoOperador ? (
            <div className="cxs-topo-acoes">
              <button
                type="button"
                className="cxs-btn primario"
                onClick={() => {
                  setNomeNovoCaixa('')
                  setModalCriar(true)
                }}
              >
                Novo terminal
              </button>
            </div>
          ) : null}
        </header>

        {erro ? (
          <p className="cxs-banner erro" role="alert">
            {erro}
          </p>
        ) : null}

        <div className="cxs-abas" role="tablist">
          <button
            type="button"
            role="tab"
            className={`cxs-aba${aba === 'ativos' ? ' ativo' : ''}`}
            aria-selected={aba === 'ativos'}
            onClick={() => setAba('ativos')}
          >
            Terminais
          </button>
          <button
            type="button"
            role="tab"
            className={`cxs-aba${aba === 'historico' ? ' ativo' : ''}`}
            aria-selected={aba === 'historico'}
            onClick={() => setAba('historico')}
          >
            Turnos fechados
          </button>
        </div>

        {carregando ? (
          <p className="cxs-detalhe-sub">Carregando…</p>
        ) : aba === 'historico' ? (
          <div className="cxs-lista">
            {!sessoesFechadas.length ? (
              <div className="cxs-vazio">Nenhum turno fechado recente.</div>
            ) : (
              sessoesFechadas.map((s) => (
                <article key={s.id} className="cxs-hist-item">
                  <div>
                    <strong>{s.caixaNome ?? `Caixa #${s.caixaId}`}</strong>
                    <p className="cxs-card-meta">
                      {formatarDataHora(s.abertoEm)}
                      {s.fechadoEm ? ` → ${formatarDataHora(s.fechadoEm)}` : ''}
                      {' · '}
                      {s.fechadoPorNome ?? s.abertoPorNome ?? '—'}
                    </p>
                  </div>
                  <div>
                    <span className="cxs-badge livre">Fechado</span>
                    <p className="cxs-card-meta" style={{ marginTop: 4 }}>
                      Vendas {formatarPreco(s.resumo.totalVendasCentavos)}
                    </p>
                  </div>
                </article>
              ))
            )}
          </div>
        ) : (
          <div
            className={`cxs-layout${caixaSelecionado || resultadoFechamento ? ' com-detalhe' : ''}`}
          >
            <div className="cxs-lista">
              {!caixasVisiveis.length ? (
                <div className="cxs-vazio">
                  {ehAdmin || podeVerTodos
                    ? 'Nenhum terminal cadastrado. Crie o primeiro acima.'
                    : 'Nenhum terminal livre ou do seu turno. Se outro operador estiver no caixa, espere liberar.'}
                </div>
              ) : (
                caixasVisiveis.map((c) => {
                  const aberto = Boolean(c.sessaoAberta)
                  const selecionado = caixaSelecionado?.id === c.id
                  return (
                    <article
                      key={c.id}
                      className={`cxs-card${selecionado ? ' selecionado' : ''}`}
                    >
                      <div className="cxs-card-titulo">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <strong>{c.nome}</strong>
                          <span
                            className={`cxs-badge ${aberto ? 'aberto' : 'livre'}`}
                          >
                            {aberto ? 'Aberto' : 'Livre'}
                          </span>
                        </div>
                        {aberto && c.sessaoAberta ? (
                          <p className="cxs-card-meta">
                            {c.sessaoAberta.abertoPorNome ?? '—'} · desde{' '}
                            {formatarDataHora(c.sessaoAberta.abertoEm)} · fundo{' '}
                            {formatarPreco(c.sessaoAberta.fundoAberturaCentavos)}
                          </p>
                        ) : (
                          <p className="cxs-card-meta">Pronto para abrir turno</p>
                        )}
                      </div>
                      <div className="cxs-card-acoes">
                        <button
                          type="button"
                          className="cxs-btn"
                          onClick={() => void selecionarCaixa(c)}
                        >
                          {ehAdmin
                            ? aberto
                              ? 'Ver turno'
                              : 'Ver'
                            : aberto
                              ? 'Gerenciar'
                              : 'Selecionar'}
                        </button>
                        {!aberto && !ehAdmin ? (
                          <button
                            type="button"
                            className="cxs-btn primario"
                            onClick={() => {
                              void selecionarCaixa(c)
                              setModalAbrir(c)
                              setFundoTexto('0,00')
                              setObsAbertura('')
                            }}
                          >
                            Abrir
                          </button>
                        ) : null}
                      </div>
                    </article>
                  )
                })
              )}
            </div>
            {painelDetalhe()}
          </div>
        )}

        {modalCriar ? (
          <div
            className="cxs-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalCriar(false)
            }}
          >
            <form className="cxs-modal" onSubmit={(e) => void confirmarCriar(e)}>
              <h2>Novo terminal</h2>
              <label className="cxs-fld">
                <span>Nome</span>
                <input
                  value={nomeNovoCaixa}
                  onChange={(e) => setNomeNovoCaixa(e.target.value)}
                  placeholder="Ex.: Caixa 01"
                  autoFocus
                  required
                />
              </label>
              <div className="cxs-form-acoes">
                <button
                  type="button"
                  className="cxs-btn"
                  onClick={() => setModalCriar(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="cxs-btn primario"
                  disabled={criando}
                >
                  {criando ? 'Criando…' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {modalAbrir ? (
          <div
            className="cxs-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalAbrir(null)
            }}
          >
            <form className="cxs-modal" onSubmit={(e) => void confirmarAbrir(e)}>
              <h2>Abrir {modalAbrir.nome}</h2>
              <label className="cxs-fld">
                <span>Operador</span>
                {modoOperador && operadorLogado ? (
                  <input value={operadorLogado.nome} disabled readOnly />
                ) : (
                  <select
                    value={usuarioAbrirId}
                    onChange={(e) => setUsuarioAbrirId(e.target.value)}
                    required
                  >
                    <option value="">Selecione…</option>
                    {usuariosAtivos.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className="cxs-fld">
                <span>Fundo de caixa (R$)</span>
                <input
                  value={fundoTexto}
                  onChange={(e) => setFundoTexto(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                />
              </label>
              <label className="cxs-fld">
                <span>Observação (opcional)</span>
                <textarea
                  value={obsAbertura}
                  onChange={(e) => setObsAbertura(e.target.value)}
                  rows={2}
                  placeholder="Ex.: troco conferido"
                />
              </label>
              <div className="cxs-form-acoes">
                <button
                  type="button"
                  className="cxs-btn"
                  onClick={() => setModalAbrir(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="cxs-btn primario"
                  disabled={abrindo}
                >
                  {abrindo ? 'Abrindo…' : 'Abrir caixa'}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {modalMov ? (
          <div
            className="cxs-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalMov(null)
            }}
          >
            <form className="cxs-modal" onSubmit={(e) => void salvarMovimento(e)}>
              <h2>{rotuloMov(modalMov)}</h2>
              <label className="cxs-fld">
                <span>Operador</span>
                {modoOperador && operadorLogado ? (
                  <input value={operadorLogado.nome} disabled readOnly />
                ) : (
                  <select
                    value={usuarioMovId}
                    onChange={(e) => setUsuarioMovId(e.target.value)}
                    required
                  >
                    <option value="">Selecione…</option>
                    {usuariosAtivos.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className="cxs-fld">
                <span>Valor (R$)</span>
                <input
                  value={movValor}
                  onChange={(e) => setMovValor(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  autoFocus
                />
              </label>
              <label className="cxs-fld">
                <span>
                  Motivo
                  {modalMov === 'SUPRIMENTO' ? ' (opcional)' : ''}
                </span>
                <input
                  value={movMotivo}
                  onChange={(e) => setMovMotivo(e.target.value)}
                  placeholder="Ex.: depósito no cofre"
                />
              </label>
              <div className="cxs-form-acoes">
                <button
                  type="button"
                  className="cxs-btn"
                  onClick={() => setModalMov(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="cxs-btn primario"
                  disabled={movSalvando}
                >
                  {movSalvando ? 'Salvando…' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </section>
    </div>
  )
}