import type { TipoVendaApi, VendaApi } from '../../api/vendas'
import {
  contarItensVenda,
  formatarReais,
  LABEL_TIPO,
  tempoAbertoCurto,
  tituloVenda,
} from './labels'

type Props = {
  vendas: VendaApi[]
  filtroTipo: TipoVendaApi | 'TODAS'
  tiposDisponiveis: TipoVendaApi[]
  carregando: boolean
  /** Admin consulta: CTA “Ver” em vez de “Continuar” */
  somenteLeitura?: boolean
  onFiltro: (t: TipoVendaApi | 'TODAS') => void
  onAbrir: (id: number) => void
}

function horaCurta(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function ListaAbertas({
  vendas,
  filtroTipo,
  tiposDisponiveis,
  carregando,
  somenteLeitura = false,
  onFiltro,
  onAbrir,
}: Props) {
  const chips: Array<TipoVendaApi | 'TODAS'> = ['TODAS', ...tiposDisponiveis]

  return (
    <div className="vendas-lista-wrap">
      <div className="vendas-filtros" role="tablist" aria-label="Filtrar por canal">
        {chips.map((t) => (
          <button
            key={t}
            type="button"
            className={`vendas-chip${filtroTipo === t ? ' ativa' : ''}`}
            aria-pressed={filtroTipo === t}
            onClick={() => onFiltro(t)}
          >
            {t === 'TODAS' ? 'Todas' : LABEL_TIPO[t]}
          </button>
        ))}
      </div>

      {carregando ? (
        <p className="vendas-vazio">Carregando vendas…</p>
      ) : vendas.length === 0 ? (
        <p className="vendas-vazio">Nenhuma venda aberta neste filtro.</p>
      ) : (
        <div className="vendas-lista">
          {vendas.map((v) => {
            const itens = contarItensVenda(v.pedidos ?? [])
            const resto = v.totais?.resto ?? v.totais?.total ?? 0
            const tempo = tempoAbertoCurto(v.abertoEm)
            return (
              <button
                key={v.id}
                type="button"
                className="vendas-card"
                onClick={() => onAbrir(v.id)}
              >
                <div className="vendas-card-meta">
                  <div className="vendas-card-topo">
                    <strong>
                      {tituloVenda(v.tipo, v.mesa?.numero)}
                      <span className="vendas-card-codigo"> · {v.codigo}</span>
                    </strong>
                    <span className="vendas-badge-status aberta">Aberta</span>
                  </div>
                  <span className="vendas-card-sub">
                    {LABEL_TIPO[v.tipo]}
                    {horaCurta(v.abertoEm) ? ` · ${horaCurta(v.abertoEm)}` : ''}
                    {tempo ? ` · ${tempo}` : ''}
                    {v.clienteNome ? ` · ${v.clienteNome}` : ''}
                    {` · ${itens} item${itens === 1 ? '' : 's'}`}
                  </span>
                </div>
                <div className="vendas-card-valor">
                  <b>{formatarReais(resto)}</b>
                  <em>{somenteLeitura ? 'Ver' : 'Continuar'}</em>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
