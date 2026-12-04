import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '@shared/api/http'
import {
  buscarSessao,
  listarCaixas,
  listarSessoes,
  type CaixaApi,
  type CaixaSessaoApi,
} from '@shared/api/caixas'
import '@shared/pages/Caixas.css'

type Aba = 'abertos' | 'historico'

function formatarPreco(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function formatarDataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function diaLocalISO(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

/** Painel administrativo: vê turnos/PDVs abertos e histórico — sem operar PDV. */
export default function MonitorTurnos() {
  const [aba, setAba] = useState<Aba>('abertos')
  const [caixas, setCaixas] = useState<CaixaApi[]>([])
  const [fechadas, setFechadas] = useState<CaixaSessaoApi[]>([])
  const [detalhe, setDetalhe] = useState<CaixaSessaoApi | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [de, setDe] = useState(() => diaLocalISO())
  const [ate, setAte] = useState(() => diaLocalISO())

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [listaCaixas, sessoesAbertas, sessoesFechadas] = await Promise.all([
        listarCaixas(),
        listarSessoes({ status: 'ABERTO', limite: 80 }),
        listarSessoes({ status: 'FECHADO', limite: 120 }),
      ])
      setCaixas(listaCaixas)
      // Preferir resumo completo das sessões abertas
      const detalhes = await Promise.all(
        sessoesAbertas.map((s) => buscarSessao(s.id).catch(() => s)),
      )
      setDetalhe((atual) => {
        if (!atual) return null
        return detalhes.find((d) => d.id === atual.id) ?? atual
      })
      // Guardar abertas enriquecidas no state via caixas + detalhe on click
      setFechadas(sessoesFechadas)
      // Anexa resumo nas sessões abertas via map em caixas.sessaoAberta — carregar detalhe ao clicar
      void detalhes
      setCaixas(
        listaCaixas.map((c) => {
          if (!c.sessaoAberta) return c
          const full = detalhes.find((d) => d.id === c.sessaoAberta!.id)
          if (!full) return c
          return {
            ...c,
            sessaoAberta: {
              ...c.sessaoAberta,
              fundoAberturaCentavos: full.fundoAberturaCentavos,
            },
            // stash totals for card (non-breaking extra field via cast)
            _resumo: full.resumo,
          } as CaixaApi & { _resumo?: CaixaSessaoApi['resumo'] }
        }),
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar os turnos.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const abertos = useMemo(
    () =>
      (caixas as Array<CaixaApi & { _resumo?: CaixaSessaoApi['resumo'] }>).filter(
        (c) => c.sessaoAberta,
      ),
    [caixas],
  )

  const historicoFiltrado = useMemo(() => {
    return fechadas.filter((s) => {
      const ref = s.fechadoEm || s.abertoEm
      const t = new Date(ref).getTime()
      if (!Number.isFinite(t)) return false
      if (de) {
        const ini = new Date(`${de}T00:00:00`).getTime()
        if (t < ini) return false
      }
      if (ate) {
        const fim = new Date(`${ate}T23:59:59.999`).getTime()
        if (t > fim) return false
      }
      return true
    })
  }, [fechadas, de, ate])

  async function verSessao(sessaoId: number) {
    setErro('')
    try {
      const s = await buscarSessao(sessaoId)
      setDetalhe(s)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar o turno.'))
    }
  }

  return (
    <div className="cxs-shell">
      <section className="cxs-page">
        <header className="cxs-topo">
          <div>
            <h1>Turnos / PDV</h1>
            <p>
              Consulta dos caixas em operação e histórico. Lançamento de venda e
              PDV ficam no app do usuário.
            </p>
          </div>
          <div className="cxs-topo-acoes">
            <button
              type="button"
              className="cxs-btn"
              onClick={() => void carregar()}
              disabled={carregando}
            >
              {carregando ? 'Atualizando…' : 'Atualizar'}
            </button>
          </div>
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
            className={`cxs-aba${aba === 'abertos' ? ' ativo' : ''}`}
            aria-selected={aba === 'abertos'}
            onClick={() => setAba('abertos')}
          >
            Abertos agora
          </button>
          <button
            type="button"
            role="tab"
            className={`cxs-aba${aba === 'historico' ? ' ativo' : ''}`}
            aria-selected={aba === 'historico'}
            onClick={() => setAba('historico')}
          >
            Histórico
          </button>
        </div>

        {carregando ? (
          <p className="cxs-detalhe-sub">Carregando…</p>
        ) : (
          <div className="cxs-layout">
            <div className="cxs-lista">
              {aba === 'abertos' ? (
                !abertos.length ? (
                  <div className="cxs-vazio">Nenhum turno aberto no momento.</div>
                ) : (
                  abertos.map((c) => {
                    const r = (
                      c as CaixaApi & { _resumo?: CaixaSessaoApi['resumo'] }
                    )._resumo
                    return (
                      <article key={c.id} className="cxs-card">
                        <div className="cxs-card-titulo">
                          <div
                            style={{
                              display: 'flex',
                              gap: 8,
                              flexWrap: 'wrap',
                              alignItems: 'center',
                            }}
                          >
                            <strong>{c.nome}</strong>
                            <span className="cxs-badge aberto">Aberto</span>
                          </div>
                          <p className="cxs-card-meta">
                            {c.sessaoAberta?.abertoPorNome ?? '—'} · desde{' '}
                            {c.sessaoAberta
                              ? formatarDataHora(c.sessaoAberta.abertoEm)
                              : '—'}
                          </p>
                          {r ? (
                            <p className="cxs-card-meta">
                              Vendas {formatarPreco(r.totalVendasCentavos)} ·{' '}
                              {r.qtdPagamentos} pag. · Sangrias{' '}
                              {formatarPreco(r.sangriasCentavos)}
                            </p>
                          ) : null}
                        </div>
                        <div className="cxs-card-acoes">
                          <button
                            type="button"
                            className="cxs-btn primario"
                            onClick={() =>
                              void verSessao(c.sessaoAberta!.id)
                            }
                          >
                            Ver turno
                          </button>
                        </div>
                      </article>
                    )
                  })
                )
              ) : (
                <>
                  <div
                    className="cxs-topo-acoes"
                    style={{ marginBottom: 12, gap: 8 }}
                  >
                    <label className="cxs-fld" style={{ margin: 0 }}>
                      <span>De</span>
                      <input
                        type="date"
                        value={de}
                        onChange={(e) => setDe(e.target.value)}
                      />
                    </label>
                    <label className="cxs-fld" style={{ margin: 0 }}>
                      <span>Até</span>
                      <input
                        type="date"
                        value={ate}
                        onChange={(e) => setAte(e.target.value)}
                      />
                    </label>
                  </div>
                  {!historicoFiltrado.length ? (
                    <div className="cxs-vazio">
                      Nenhum turno fechado neste período.
                    </div>
                  ) : (
                    historicoFiltrado.map((s) => (
                      <article key={s.id} className="cxs-hist-item">
                        <div>
                          <strong>{s.caixaNome ?? `Caixa #${s.caixaId}`}</strong>
                          <p className="cxs-card-meta">
                            {formatarDataHora(s.abertoEm)}
                            {s.fechadoEm
                              ? ` → ${formatarDataHora(s.fechadoEm)}`
                              : ''}
                            {' · '}
                            {s.abertoPorNome ?? '—'}
                            {s.fechadoPorNome
                              ? ` · fechado por ${s.fechadoPorNome}`
                              : ''}
                          </p>
                          <p className="cxs-card-meta">
                            Vendas{' '}
                            {formatarPreco(s.resumo?.totalVendasCentavos ?? 0)}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="cxs-btn"
                          onClick={() => void verSessao(s.id)}
                        >
                          Detalhe
                        </button>
                      </article>
                    ))
                  )}
                </>
              )}
            </div>

            <div className="cxs-detalhe">
              {!detalhe ? (
                <>
                  <h2>Detalhe do turno</h2>
                  <p className="cxs-detalhe-sub">
                    Selecione um turno aberto ou do histórico.
                  </p>
                </>
              ) : (
                <>
                  <h2>{detalhe.caixaNome ?? `Caixa #${detalhe.caixaId}`}</h2>
                  <p className="cxs-detalhe-sub">
                    {detalhe.status === 'ABERTO' ? 'Aberto' : 'Fechado'} ·{' '}
                    {detalhe.abertoPorNome ?? '—'} ·{' '}
                    {formatarDataHora(detalhe.abertoEm)}
                    {detalhe.fechadoEm
                      ? ` → ${formatarDataHora(detalhe.fechadoEm)}`
                      : ''}
                  </p>
                  <div className="cxs-stats">
                    <div className="cxs-stat">
                      <span>Vendas</span>
                      <strong>
                        {formatarPreco(detalhe.resumo.totalVendasCentavos)}
                      </strong>
                      <em>{detalhe.resumo.qtdPagamentos} pagamentos</em>
                    </div>
                    <div className="cxs-stat">
                      <span>Sangrias</span>
                      <strong>
                        {formatarPreco(detalhe.resumo.sangriasCentavos)}
                      </strong>
                    </div>
                    <div className="cxs-stat">
                      <span>Despesas</span>
                      <strong>
                        {formatarPreco(detalhe.resumo.despesasCentavos)}
                      </strong>
                    </div>
                    <div className="cxs-stat">
                      <span>Suprimentos</span>
                      <strong>
                        {formatarPreco(detalhe.resumo.suprimentosCentavos)}
                      </strong>
                    </div>
                    <div className="cxs-stat">
                      <span>Fundo</span>
                      <strong>
                        {formatarPreco(detalhe.fundoAberturaCentavos)}
                      </strong>
                    </div>
                  </div>
                  {(detalhe.resumo.porForma ?? []).length > 0 ? (
                    <div className="cxs-movs">
                      <h3>Por forma de pagamento</h3>
                      <ul className="cxs-mov-lista">
                        {detalhe.resumo.porForma!.map((f) => (
                          <li key={`${f.formaPagamentoId}-${f.codigo}`}>
                            <div>
                              <strong>{f.nome}</strong>
                              <span className="cxs-card-meta">
                                {f.qtd} lançamento(s)
                              </span>
                            </div>
                            <b>{formatarPreco(f.totalCentavos)}</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="cxs-movs">
                    <h3>Movimentos</h3>
                    {!detalhe.resumo.movimentos.length ? (
                      <p className="cxs-detalhe-sub">Sem movimentos.</p>
                    ) : (
                      <ul className="cxs-mov-lista">
                        {detalhe.resumo.movimentos.map((m) => (
                          <li key={m.id}>
                            <div>
                              <strong>{m.tipo}</strong>
                              <span className="cxs-card-meta">
                                {m.usuarioNome ?? '—'} ·{' '}
                                {formatarDataHora(m.criadoEm)}
                                {m.motivo ? ` · ${m.motivo}` : ''}
                              </span>
                            </div>
                            <b>{formatarPreco(m.valorCentavos)}</b>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {(detalhe.conferencia ?? []).length > 0 ? (
                    <div className="cxs-conf-lista">
                      <h3>Conferência</h3>
                      {(detalhe.conferencia ?? []).map((c) => (
                        <article
                          key={c.id}
                          className={`cxs-conf-card${c.diferencaCentavos !== 0 ? ' dif' : ''}`}
                        >
                          <strong>{c.rotulo}</strong>
                          <p>
                            Informado {formatarPreco(c.valorInformadoCentavos)} ·
                            Sistema {formatarPreco(c.valorSistemaCentavos)} · Diff{' '}
                            {formatarPreco(c.diferencaCentavos)}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
