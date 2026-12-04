import { useMemo, useState } from 'react'
import type { StatusVendaApi, TipoVendaApi, VendaApi } from '../../api/vendas'
import {
  formatarReais,
  LABEL_STATUS_VENDA,
  LABEL_TIPO,
  tituloVenda,
} from './labels'

type Props = {
  vendas: VendaApi[]
  carregando: boolean
  /** Admin: busca, status, canal e datas começam fechados. A lista de hoje fica à vista. */
  recolherFiltros?: boolean
  onAbrir: (id: number) => void
  onAtualizar: () => void
}

function diaLocalISO(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function horaCurta(iso: string | null | undefined) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

export default function HistoricoVendas({
  vendas,
  carregando,
  recolherFiltros = false,
  onAbrir,
  onAtualizar,
}: Props) {
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<StatusVendaApi | 'TODAS'>('TODAS')
  const [tipo, setTipo] = useState<TipoVendaApi | 'TODAS'>('TODAS')
  const [de, setDe] = useState(() => diaLocalISO())
  const [ate, setAte] = useState(() => diaLocalISO())

  const filtradas = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR')
    return vendas
      .filter((v) => {
        if (recolherFiltros && v.status === 'ABERTA') return false
        return status === 'TODAS' || v.status === status
      })
      .filter((v) => tipo === 'TODAS' || v.tipo === tipo)
      .filter((v) => {
        const ref = v.fechadoEm || v.canceladoEm || v.abertoEm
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
      .filter((v) => {
        if (!q) return true
        const mesa = v.mesa?.numero != null ? String(v.mesa.numero) : ''
        return (
          v.codigo.toLocaleLowerCase('pt-BR').includes(q) ||
          mesa.includes(q) ||
          (v.clienteNome ?? '').toLocaleLowerCase('pt-BR').includes(q) ||
          LABEL_TIPO[v.tipo].toLocaleLowerCase('pt-BR').includes(q) ||
          LABEL_STATUS_VENDA[v.status]
            .toLocaleLowerCase('pt-BR')
            .includes(q)
        )
      })
  }, [vendas, status, tipo, de, ate, busca, recolherFiltros])

  const totais = useMemo(() => {
    let faturado = 0
    let qtdFechadas = 0
    let qtdCanceladas = 0
    for (const v of filtradas) {
      if (v.status === 'FECHADA') {
        faturado += v.totais?.total ?? 0
        qtdFechadas += 1
      } else if (v.status === 'CANCELADA') {
        qtdCanceladas += 1
      }
    }
    return { faturado, qtdFechadas, qtdCanceladas }
  }, [filtradas])

  const filtros = (
    <div className="vendas-hist-filtros">
      <input
        className="vendas-hist-busca"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar código, mesa, cliente…"
        aria-label="Buscar no histórico"
      />
      <div className="vendas-hist-row">
        <label className="vendas-hist-campo">
          <span>Status</span>
          <select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as StatusVendaApi | 'TODAS')
            }
          >
            <option value="TODAS">Todos</option>
            <option value="FECHADA">Fechadas</option>
            <option value="CANCELADA">Canceladas</option>
            {recolherFiltros ? null : (
              <option value="ABERTA">Abertas</option>
            )}
          </select>
        </label>
        <label className="vendas-hist-campo">
          <span>Canal</span>
          <select
            value={tipo}
            onChange={(e) =>
              setTipo(e.target.value as TipoVendaApi | 'TODAS')
            }
          >
            <option value="TODAS">Todos</option>
            {(Object.keys(LABEL_TIPO) as TipoVendaApi[]).map((t) => (
              <option key={t} value={t}>
                {LABEL_TIPO[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="vendas-hist-campo">
          <span>De</span>
          <input
            type="date"
            value={de}
            onChange={(e) => setDe(e.target.value)}
          />
        </label>
        <label className="vendas-hist-campo">
          <span>Até</span>
          <input
            type="date"
            value={ate}
            onChange={(e) => setAte(e.target.value)}
          />
        </label>
        {recolherFiltros ? null : (
          <button
            type="button"
            className="vendas-btn"
            onClick={onAtualizar}
            disabled={carregando}
          >
            Atualizar
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="vendas-historico">
      {recolherFiltros ? (
        <details className="vendas-avancado">
          <summary>Outro dia, status ou canal</summary>
          <p className="vendas-avancado-hint">
            A lista abaixo já é de hoje. Abra aqui para outro período, só
            canceladas, ou um canal.
          </p>
          {filtros}
        </details>
      ) : (
        filtros
      )}

      <div className="vendas-hist-resumo">
        <div>
          <span>Resultados</span>
          <strong>{filtradas.length}</strong>
        </div>
        <div>
          <span>Fechadas</span>
          <strong>{totais.qtdFechadas}</strong>
        </div>
        <div>
          <span>Canceladas</span>
          <strong>{totais.qtdCanceladas}</strong>
        </div>
        <div>
          <span>Faturado</span>
          <strong>{formatarReais(totais.faturado)}</strong>
        </div>
      </div>
      {recolherFiltros ? (
        <div className="vendas-hist-legenda-row">
          <p className="vendas-avancado-hint vendas-hist-legenda">
            Faturado soma só as fechadas. Cancelada não entra no valor.
          </p>
          <button
            type="button"
            className="vendas-btn"
            onClick={onAtualizar}
            disabled={carregando}
          >
            Atualizar
          </button>
        </div>
      ) : null}

      {carregando ? (
        <p className="vendas-vazio">Carregando histórico…</p>
      ) : filtradas.length === 0 ? (
        <p className="vendas-vazio">
          {recolherFiltros
            ? 'Nada fechado ou cancelado neste período.'
            : 'Nenhuma venda neste filtro.'}
        </p>
      ) : (
        <div className="vendas-lista">
          {filtradas.map((v) => (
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
                  <span
                    className={`vendas-badge-status ${v.status.toLowerCase()}`}
                  >
                    {LABEL_STATUS_VENDA[v.status]}
                  </span>
                </div>
                <span className="vendas-card-sub">
                  {LABEL_TIPO[v.tipo]} · {horaCurta(v.fechadoEm || v.abertoEm)}
                  {v.clienteNome ? ` · ${v.clienteNome}` : ''}
                </span>
              </div>
              <div className="vendas-card-valor">
                <b>{formatarReais(v.totais?.total ?? 0)}</b>
                <em>Ver</em>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
