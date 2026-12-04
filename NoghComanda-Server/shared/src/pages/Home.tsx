import { useCallback, useEffect, useMemo, useState } from 'react'
import { listarCaixas, listarSessoes } from '../api/caixas'
import { listarProdutos } from '../api/cardapio/produtos/listar'
import { ApiError } from '../api/http'
import { listarUsuarios } from '../api/usuarios'
import { listarVendas, type VendaApi } from '../api/vendas'
import { formatarReais, LABEL_TIPO } from './vendas/labels'
import './Home.css'

type HomeProps = {
  onIr?: (pagina: string) => void
}

function mensagemErro(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

function ehHoje(iso: string | null | undefined) {
  if (!iso) return false
  const d = new Date(iso)
  const hoje = new Date()
  return (
    d.getFullYear() === hoje.getFullYear() &&
    d.getMonth() === hoje.getMonth() &&
    d.getDate() === hoje.getDate()
  )
}

function sessaoContaNoDia(abertoEm: string, fechadoEm: string | null) {
  return ehHoje(abertoEm) || ehHoje(fechadoEm)
}

export default function Home({ onIr }: HomeProps) {
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [caixasAbertos, setCaixasAbertos] = useState(0)
  const [rolamentoDia, setRolamentoDia] = useState(0)
  const [vendasAbertas, setVendasAbertas] = useState(0)
  const [vendasFechadasHoje, setVendasFechadasHoje] = useState(0)
  const [faturamentoHoje, setFaturamentoHoje] = useState(0)
  const [produtosAtivos, setProdutosAtivos] = useState(0)
  const [usuariosAtivos, setUsuariosAtivos] = useState(0)
  const [vendas, setVendas] = useState<VendaApi[]>([])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [
        caixas,
        sessoesAbertas,
        sessoesFechadas,
        vendasTodas,
        produtos,
        usuarios,
      ] = await Promise.all([
        listarCaixas(),
        listarSessoes({ status: 'ABERTO' }),
        listarSessoes({ status: 'FECHADO', limite: 80 }),
        listarVendas({ todas: true }),
        listarProdutos(),
        listarUsuarios(),
      ])

      setCaixasAbertos(caixas.filter((c) => c.sessaoAberta).length)

      const sessoesDia = [
        ...sessoesAbertas.filter((s) => sessaoContaNoDia(s.abertoEm, s.fechadoEm)),
        ...sessoesFechadas.filter((s) =>
          sessaoContaNoDia(s.abertoEm, s.fechadoEm),
        ),
      ]
      const idsVistos = new Set<number>()
      let rolamento = 0
      for (const s of sessoesDia) {
        if (idsVistos.has(s.id)) continue
        idsVistos.add(s.id)
        rolamento += s.resumo?.totalVendasCentavos ?? 0
      }
      setRolamentoDia(rolamento)

      const abertas = vendasTodas.filter((v) => v.status === 'ABERTA')
      const fechadasHoje = vendasTodas.filter(
        (v) => v.status === 'FECHADA' && ehHoje(v.fechadoEm),
      )
      setVendasAbertas(abertas.length)
      setVendasFechadasHoje(fechadasHoje.length)
      setFaturamentoHoje(
        fechadasHoje.reduce((acc, v) => acc + (v.totais?.total ?? 0), 0),
      )

      setProdutosAtivos(produtos.filter((p) => p.status).length)
      setUsuariosAtivos(usuarios.filter((u) => u.status).length)
      setVendas(vendasTodas)
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar o painel.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const metricas = useMemo(
    () => [
      {
        label: 'Caixas abertos',
        valor: String(caixasAbertos),
        hint: 'Terminais com turno ativo',
        destaque: false,
      },
      {
        label: 'Rolamento do dia',
        valor: formatarReais(rolamentoDia),
        hint: 'Vendas nos turnos de hoje',
        destaque: true,
      },
      {
        label: 'Vendas abertas',
        valor: String(vendasAbertas),
        hint: 'Comandas em andamento',
        destaque: false,
      },
      {
        label: 'Vendas fechadas hoje',
        valor: String(vendasFechadasHoje),
        hint: 'Finalizadas no dia',
        destaque: false,
      },
      {
        label: 'Faturamento hoje',
        valor: formatarReais(faturamentoHoje),
        hint: 'Total das vendas fechadas',
        destaque: true,
      },
      {
        label: 'Produtos ativos',
        valor: String(produtosAtivos),
        hint: 'Itens no cardápio',
        destaque: false,
      },
      {
        label: 'Usuários ativos',
        valor: String(usuariosAtivos),
        hint: 'Operadores habilitados',
        destaque: false,
      },
    ],
    [
      caixasAbertos,
      rolamentoDia,
      vendasAbertas,
      vendasFechadasHoje,
      faturamentoHoje,
      produtosAtivos,
      usuariosAtivos,
    ],
  )

  const semana = useMemo(() => {
    const dias: Array<{ chave: string; rotulo: string; total: number; qtd: number }> =
      []
    const agora = new Date()
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(agora)
      d.setDate(agora.getDate() - i)
      d.setHours(0, 0, 0, 0)
      dias.push({
        chave: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
        rotulo: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
        total: 0,
        qtd: 0,
      })
    }
    const mapa = new Map(dias.map((d) => [d.chave, d]))
    for (const v of vendas) {
      if (v.status !== 'FECHADA' || !v.fechadoEm) continue
      const d = new Date(v.fechadoEm)
      const chave = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
      const dia = mapa.get(chave)
      if (!dia) continue
      dia.total += v.totais?.total ?? 0
      dia.qtd += 1
    }
    const pico = Math.max(...dias.map((d) => d.total), 1)
    return { dias, pico }
  }, [vendas])

  const canais = useMemo(() => {
    const acc = new Map<string, number>()
    for (const v of vendas) {
      if (v.status !== 'FECHADA' || !ehHoje(v.fechadoEm)) continue
      const nome = LABEL_TIPO[v.tipo] || v.tipo
      acc.set(nome, (acc.get(nome) ?? 0) + (v.totais?.total ?? 0))
    }
    const lista = [...acc.entries()]
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => b.total - a.total)
    const soma = lista.reduce((s, i) => s + i.total, 0) || 1
    return { lista, soma }
  }, [vendas])

  const atalhos = [
    { id: 'pdv', titulo: 'Turnos', desc: 'Quem está no caixa agora' },
    { id: 'vendas', titulo: 'Vendas', desc: 'Consulta e histórico' },
    { id: 'caixas', titulo: 'Caixas', desc: 'Terminais e conferência' },
    { id: 'cardapio', titulo: 'Cardápio', desc: 'Produtos e preços' },
  ]

  return (
    <div className="home-shell">
      <section className="home-page">
        <header className="home-topo">
          <div>
            <h1>Início</h1>
            <p>Visão geral do restaurante hoje.</p>
          </div>
          <button
            type="button"
            className="home-btn"
            onClick={() => void carregar()}
            disabled={carregando}
          >
            {carregando ? 'Atualizando…' : 'Atualizar'}
          </button>
        </header>

        {erro ? (
          <p className="home-banner erro" role="alert">
            {erro}
          </p>
        ) : null}

        {carregando ? (
          <p style={{ color: '#6b7280' }}>Carregando indicadores…</p>
        ) : (
          <>
            <div className="home-grid">
              {metricas.map((m) => (
                <article
                  key={m.label}
                  className={`home-card${m.destaque ? ' destaque' : ''}`}
                >
                  <span className="home-card-label">{m.label}</span>
                  <p className="home-card-valor">{m.valor}</p>
                  <p className="home-card-hint">{m.hint}</p>
                </article>
              ))}
            </div>

            <div className="home-graficos">
              <section className="home-grafico" aria-label="Faturamento dos últimos 7 dias">
                <header>
                  <h2>Últimos 7 dias</h2>
                  <p>Vendas fechadas, em reais.</p>
                </header>
                <div className="home-barras">
                  {semana.dias.map((d) => (
                    <div key={d.chave} className="home-barra">
                      <span className="home-barra-valor">
                        {d.total > 0 ? formatarReais(d.total) : '—'}
                      </span>
                      <span className="home-barra-trilho">
                        <span
                          className="home-barra-fill"
                          style={{
                          height:
                            d.total > 0
                              ? `${(d.total / semana.pico) * 100}%`
                              : '0%',
                        }}
                        />
                      </span>
                      <span className="home-barra-dia">{d.rotulo}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="home-grafico" aria-label="Canais de hoje">
                <header>
                  <h2>Canais de hoje</h2>
                  <p>De onde veio o faturamento.</p>
                </header>
                {canais.lista.length === 0 ? (
                  <p className="home-grafico-vazio">Nenhuma venda fechada hoje.</p>
                ) : (
                  <ul className="home-canais">
                    {canais.lista.map((c) => (
                      <li key={c.nome}>
                        <div>
                          <strong>{c.nome}</strong>
                          <span>{formatarReais(c.total)}</span>
                        </div>
                        <span className="home-canal-trilho">
                          <span
                            style={{ width: `${(c.total / canais.soma) * 100}%` }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className="home-atalhos" aria-label="Atalhos">
              <h2>Acesso rápido</h2>
              <div className="home-atalhos-grid">
                {atalhos.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className="home-link"
                    onClick={() => onIr?.(a.id)}
                  >
                    {a.titulo}
                    <span>{a.desc}</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </section>
    </div>
  )
}