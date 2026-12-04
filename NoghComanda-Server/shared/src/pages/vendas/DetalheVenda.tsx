import { useEffect, useMemo, useState } from 'react'
import type { CategoriaApi } from '../../api/cardapio/categorias/tipos'
import type { GrupoExtraApi } from '../../api/cardapio/grupos-extras/tipos'
import type { ProdutoApi } from '../../api/cardapio/produtos/tipos'
import type { FormaPagamentoApi } from '../../api/formas-pagamento'
import type { ItemPedidoBody, VendaApi } from '../../api/vendas'
import CatalogoVenda, { type LinhaRascunho } from './CatalogoVenda'
import {
  formatarReais,
  LABEL_STATUS_PEDIDO,
  LABEL_STATUS_VENDA,
  LABEL_TIPO,
  tituloVenda,
} from './labels'
import PagamentoVenda from './PagamentoVenda'

type Props = {
  venda: VendaApi
  categorias: CategoriaApi[]
  produtos: ProdutoApi[]
  grupos: GrupoExtraApi[]
  formas: FormaPagamentoApi[]
  enviando: boolean
  /** Administrativo: só visualiza conta/itens */
  somenteLeitura?: boolean
  podePagar?: boolean
  podeCancelarItem?: boolean
  podeCancelarVenda?: boolean
  /** PDV: balcão é a conta da vez; o seletor pula para uma comanda já aberta. */
  emPdv?: boolean
  abertas?: VendaApi[]
  podeNovoBalcao?: boolean
  onTrocarVenda?: (id: number) => void
  onNovoBalcao?: () => void
  onVoltar: () => void
  onEnviarPedido: (itens: ItemPedidoBody[]) => Promise<boolean>
  onCancelarItem: (pedidoId: number, itemId: number) => void
  onPagar: (body: {
    formaPagamentoId: number
    valorCentavos: number
    valorRecebidoCentavos?: number
  }) => void
  onFecharVenda: () => void
  onCancelarVenda: () => void
}

function subtotalLinha(preco: number, qtd: number) {
  return preco * qtd
}

function vendaTemItens(v: VendaApi) {
  return (v.pedidos ?? []).some(
    (p) =>
      p.status !== 'CANCELADO' && (p.itens ?? []).some((i) => !i.cancelado),
  )
}

export default function DetalheVenda({
  venda,
  categorias,
  produtos,
  grupos,
  formas,
  enviando,
  somenteLeitura = false,
  podePagar = true,
  podeCancelarItem = true,
  podeCancelarVenda = true,
  emPdv = false,
  abertas = [],
  onTrocarVenda,
  onNovoBalcao,
  onVoltar,
  onEnviarPedido,
  onCancelarItem,
  onPagar,
  onFecharVenda,
  onCancelarVenda,
}: Props) {
  const [rascunho, setRascunho] = useState<LinhaRascunho[]>([])
  const [pagarAberto, setPagarAberto] = useState(false)
  const [mostrarContaMobile, setMostrarContaMobile] = useState(false)
  const [avisoTroca, setAvisoTroca] = useState('')

  const rascunhoTotal = useMemo(
    () =>
      rascunho.reduce(
        (s, l) => s + subtotalLinha(l.previewPreco, l.quantidade ?? 1),
        0,
      ),
    [rascunho],
  )

  const rascunhoItens = useMemo(
    () => rascunho.reduce((s, l) => s + (l.quantidade ?? 1), 0),
    [rascunho],
  )

  const aberta = venda.status === 'ABERTA' && !somenteLeitura
  const totalVisivel = venda.totais.total + rascunhoTotal
  const statusClass = venda.status.toLowerCase()
  const notasDaConta = useMemo(() => {
    const notas: { rotulo: string; texto: string }[] = []
    if (venda.clienteTelefone) {
      notas.push({ rotulo: 'Telefone', texto: venda.clienteTelefone })
    }
    if (venda.clienteEndereco) {
      notas.push({ rotulo: 'Endereço', texto: venda.clienteEndereco })
    }
    if (venda.observacao) {
      notas.push({ rotulo: 'Obs. da conta', texto: venda.observacao })
    }
    if (venda.canceladoMotivo) {
      notas.push({
        rotulo: 'Motivo do cancelamento',
        texto: venda.canceladoMotivo,
      })
    }
    if (venda.ehAgendado && venda.agendadoPara) {
      let quando = venda.agendadoPara
      try {
        quando = new Date(venda.agendadoPara).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch {
        /* mantém o texto original */
      }
      notas.push({ rotulo: 'Agendado para', texto: quando })
    }
    return notas
  }, [venda])

  useEffect(() => {
    setRascunho([])
    setAvisoTroca('')
    setPagarAberto(false)
    setMostrarContaMobile(false)
  }, [venda.id])

  useEffect(() => {
    if (!mostrarContaMobile && !pagarAberto) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && mostrarContaMobile) {
        setMostrarContaMobile(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [mostrarContaMobile, pagarAberto])

  function adicionarAoRascunho(linha: LinhaRascunho) {
    if (emPdv && venda.tipo === 'BALCAO' && venda.status === 'ABERTA') {
      void onEnviarPedido([
        {
          tamanhoId: linha.tamanhoId,
          quantidade: linha.quantidade,
          observacao: linha.observacao,
          extras: linha.extras,
        },
      ])
      return
    }
    const simples =
      !linha.observacao && (!linha.extras || linha.extras.length === 0)
    setRascunho((atual) => {
      if (simples) {
        const idx = atual.findIndex(
          (l) =>
            l.tamanhoId === linha.tamanhoId &&
            !l.observacao &&
            (!l.extras || l.extras.length === 0),
        )
        if (idx >= 0) {
          return atual.map((l, i) =>
            i === idx
              ? {
                  ...l,
                  quantidade: (l.quantidade ?? 1) + (linha.quantidade ?? 1),
                }
              : l,
          )
        }
      }
      return [...atual, linha]
    })
  }

  function mudarQtd(key: string, delta: number) {
    setRascunho((lista) =>
      lista
        .map((l) => {
          if (l.key !== key) return l
          const q = Math.max(0, (l.quantidade ?? 1) + delta)
          return { ...l, quantidade: q }
        })
        .filter((l) => (l.quantidade ?? 1) > 0),
    )
  }

  async function enviar() {
    if (!rascunho.length || enviando) return
    const ok = await onEnviarPedido(
      rascunho.map(({ tamanhoId, quantidade, observacao, extras }) => ({
        tamanhoId,
        quantidade,
        observacao,
        extras,
      })),
    )
    if (ok) {
      setRascunho([])
      setMostrarContaMobile(false)
    }
  }

  function renderItensConta(opts: {
    permitirEditar: boolean
    mostrarStatusPedido?: boolean
  }) {
    const mostrarStatus = opts.mostrarStatusPedido !== false
    return (
      <>
        {venda.pedidos.length === 0 &&
        (!opts.permitirEditar || rascunho.length === 0) ? (
          <p className="vendas-conta-vazia">
            {opts.permitirEditar
              ? 'Nenhum item ainda. Toque no cardápio para adicionar.'
              : 'Nenhum item nesta venda.'}
          </p>
        ) : null}

        {venda.pedidos.map((ped) => (
          <div key={ped.id} className="vendas-pedido-bloco">
            <h4>
              {ped.codigo}
              {mostrarStatus ? (
                <span className="vendas-pedido-status">
                  {LABEL_STATUS_PEDIDO[ped.status]}
                </span>
              ) : null}
            </h4>
            {ped.itens.map((item) => {
              const extrasSum = (item.extras ?? []).reduce(
                (s, e) => s + e.precoCentavos * e.quantidade,
                0,
              )
              const linha = (item.precoCentavos + extrasSum) * item.quantidade
              return (
                <div
                  key={item.id}
                  className={`vendas-item-linha${item.cancelado ? ' cancelado' : ''}`}
                >
                  <div className="vendas-item-info">
                    <strong>
                      {item.quantidade}× {item.nomeProduto}
                      {item.nomeTamanho && item.nomeTamanho !== 'Único'
                        ? ` (${item.nomeTamanho})`
                        : ''}
                    </strong>
                    {(item.extras ?? []).map((e) => (
                      <small key={e.id}>
                        + {e.quantidade}× {e.nomeExtra}
                        {e.nomeTamanho && e.nomeTamanho !== 'Único'
                          ? ` ${e.nomeTamanho}`
                          : ''}
                      </small>
                    ))}
                    {item.observacao ? (
                      <small>Obs: {item.observacao}</small>
                    ) : null}
                  </div>
                  <div className="vendas-item-dir">
                    <div className="vendas-valor-num">
                      {formatarReais(item.cancelado ? 0 : linha)}
                    </div>
                    {opts.permitirEditar &&
                    aberta &&
                    podeCancelarItem &&
                    !item.cancelado &&
                    ped.status !== 'CANCELADO' ? (
                      <button
                        type="button"
                        className="vendas-btn fantasma vendas-btn-mini"
                        disabled={enviando}
                        onClick={() => onCancelarItem(ped.id, item.id)}
                      >
                        Cancelar
                      </button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ))}

        {opts.permitirEditar && rascunho.length > 0 ? (
          <div className="vendas-pedido-bloco vendas-rascunho-bloco">
            <h4>
              Rascunho
              <span className="vendas-pedido-status aviso">Não enviado</span>
            </h4>
            {rascunho.map((l) => (
              <div key={l.key} className="vendas-rascunho-linha">
                <div className="vendas-item-info">
                  <strong>
                    {l.quantidade}× {l.previewNome}
                  </strong>
                  {(l.previewExtras ?? []).map((e, i) => (
                    <small key={`${l.key}-ex-${i}`}>
                      + {e.quantidade}× {e.nome}
                      {(l.quantidade ?? 1) > 1
                        ? ` (cada · ${e.quantidade * (l.quantidade ?? 1)}× total)`
                        : ''}
                    </small>
                  ))}
                  {l.observacao ? <small>Obs: {l.observacao}</small> : null}
                </div>
                <div className="vendas-item-dir">
                  <div className="vendas-valor-num">
                    {formatarReais(l.previewPreco * (l.quantidade ?? 1))}
                  </div>
                  <div className="vendas-rascunho-acoes">
                    <button
                      type="button"
                      aria-label={`Remover 1 ${l.previewNome}`}
                      onClick={() => mudarQtd(l.key, -1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label={`Adicionar 1 ${l.previewNome}`}
                      onClick={() => mudarQtd(l.key, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {venda.pagamentos.length > 0 ? (
          <div className="vendas-pedido-bloco">
            <h4>Pagamentos</h4>
            {venda.pagamentos.map((p) => (
              <div key={p.id} className="vendas-item-linha">
                <div className="vendas-item-info">
                  <strong>{p.formaPagamento?.nome ?? 'Pagamento'}</strong>
                  {p.trocoCentavos > 0 ? (
                    <small>Troco {formatarReais(p.trocoCentavos)}</small>
                  ) : null}
                </div>
                <div className="vendas-valor-num">
                  {formatarReais(p.valorCentavos)}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </>
    )
  }

  function renderTotais(incluirRascunho: boolean) {
    return (
      <div className="vendas-totais">
        <div className="vendas-totais-linha">
          <span>Subtotal</span>
          <span>{formatarReais(venda.totais.subtotal)}</span>
        </div>
        {venda.totais.desconto > 0 ? (
          <div className="vendas-totais-linha">
            <span>Desconto</span>
            <span>−{formatarReais(venda.totais.desconto)}</span>
          </div>
        ) : null}
        {venda.totais.acrescimo > 0 ? (
          <div className="vendas-totais-linha">
            <span>Acréscimo</span>
            <span>{formatarReais(venda.totais.acrescimo)}</span>
          </div>
        ) : null}
        {venda.totais.taxaServico > 0 ? (
          <div className="vendas-totais-linha">
            <span>Taxa serviço</span>
            <span>{formatarReais(venda.totais.taxaServico)}</span>
          </div>
        ) : null}
        {venda.totais.taxaEntrega > 0 ? (
          <div className="vendas-totais-linha">
            <span>Entrega</span>
            <span>{formatarReais(venda.totais.taxaEntrega)}</span>
          </div>
        ) : null}
        {incluirRascunho && rascunhoTotal > 0 ? (
          <div className="vendas-totais-linha destaque-rascunho">
            <span>Rascunho</span>
            <span>{formatarReais(rascunhoTotal)}</span>
          </div>
        ) : null}
        <div className="vendas-totais-linha total">
          <span>Total</span>
          <span>
            {formatarReais(
              incluirRascunho ? totalVisivel : venda.totais.total,
            )}
          </span>
        </div>
        {venda.totais.pago > 0 ? (
          <div className="vendas-totais-linha">
            <span>Pago</span>
            <span>{formatarReais(venda.totais.pago)}</span>
          </div>
        ) : null}
        {venda.totais.resto > 0 ? (
          <div className="vendas-totais-linha resto">
            <span>Restante</span>
            <span>{formatarReais(venda.totais.resto)}</span>
          </div>
        ) : venda.status === 'ABERTA' && venda.totais.total > 0 ? (
          <div className="vendas-totais-linha resto quitado">
            <span>Restante</span>
            <span>Quitado</span>
          </div>
        ) : null}
      </div>
    )
  }

  function renderConta(opts: { fecharMobile?: boolean }) {
    return (
      <div className="vendas-painel vendas-conta">
        {opts.fecharMobile ? (
          <div className="vendas-modal-alca" aria-hidden="true" />
        ) : null}
        <div className="vendas-painel-titulo vendas-conta-titulo">
          <div>
            <h3>Conta</h3>
            {rascunhoItens > 0 && !emPdv ? (
              <span className="vendas-conta-hint">
                {rascunhoItens} no rascunho — envie para a cozinha
              </span>
            ) : null}
          </div>
          {opts.fecharMobile ? (
            <button
              type="button"
              className="vendas-modal-fechar vendas-conta-fechar-mobile"
              aria-label="Fechar conta"
              onClick={() => setMostrarContaMobile(false)}
            >
              ✕
            </button>
          ) : null}
        </div>
        <div className="vendas-conta-corpo">
          {renderItensConta({ permitirEditar: true })}
        </div>

        {renderTotais(true)}

        {aberta && !balcaoLivre ? (
          <div className="vendas-conta-acoes">
            {emPdv && venda.tipo === 'BALCAO' ? null : (
              <button
                type="button"
                className="vendas-btn primario"
                disabled={enviando || rascunho.length === 0}
                onClick={() => void enviar()}
              >
                {enviando
                  ? 'Enviando…'
                  : rascunhoItens > 0
                    ? `Enviar pedido (${rascunhoItens})`
                    : 'Nada para enviar'}
              </button>
            )}
            <div className="vendas-conta-acoes-row">
              {podePagar ? (
                <button
                  type="button"
                  className={`vendas-btn${emPdv ? ' primario' : ''}`}
                  disabled={enviando || venda.totais.total <= 0}
                  onClick={() => {
                    setMostrarContaMobile(false)
                    setPagarAberto(true)
                  }}
                >
                  {venda.totais.resto <= 0 ? 'Fechar venda' : 'Pagar'}
                </button>
              ) : null}
              {podeCancelarVenda ? (
                <button
                  type="button"
                  className="vendas-btn perigo"
                  disabled={enviando}
                  onClick={() => {
                    setMostrarContaMobile(false)
                    onCancelarVenda()
                  }}
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="vendas-conta-acoes">
            <p className="vendas-conta-vazia">
              Venda {LABEL_STATUS_VENDA[venda.status].toLowerCase()}
            </p>
          </div>
        )}
      </div>
    )
  }

  function pedirTroca(valor: string) {
    if (rascunho.length > 0) {
      setAvisoTroca('Envie o que está no rascunho antes de trocar de conta.')
      return
    }
    setAvisoTroca('')
    if (valor === 'novo' || valor === 'livre') {
      onNovoBalcao?.()
      return
    }
    const id = Number(valor)
    if (!Number.isFinite(id) || id === venda.id) return
    onTrocarVenda?.(id)
  }

  const noBalcao =
    emPdv && venda.tipo === 'BALCAO' && venda.status === 'ABERTA'
  const balcaoLivre = noBalcao && !vendaTemItens(venda)

  function renderSeletorPdv() {
    if (!emPdv) return null
    const aPagar = abertas.filter(
      (v) =>
        v.id !== venda.id &&
        v.status === 'ABERTA' &&
        (v.totais?.resto ?? v.totais?.total ?? 0) > 0,
    )
    if (aPagar.length === 0 && noBalcao) return null
    return (
      <div className="vendas-pdv-troca">
        <label>
          <span>A pagar</span>
          <select
            aria-label="Vendas a pagar"
            value={noBalcao ? 'livre' : String(venda.id)}
            disabled={enviando}
            onChange={(e) => pedirTroca(e.target.value)}
          >
            <option value="livre">Caixa livre</option>
            {!noBalcao ? (
              <option value={String(venda.id)}>
                {tituloVenda(venda.tipo, venda.mesa?.numero)} ·{' '}
                {formatarReais(venda.totais?.resto ?? venda.totais?.total ?? 0)}
              </option>
            ) : null}
            {aPagar.map((v) => (
              <option key={v.id} value={String(v.id)}>
                {tituloVenda(v.tipo, v.mesa?.numero)} ·{' '}
                {formatarReais(v.totais?.resto ?? v.totais?.total ?? 0)}
              </option>
            ))}
          </select>
        </label>
        {avisoTroca ? <p className="vendas-pdv-troca-aviso">{avisoTroca}</p> : null}
      </div>
    )
  }

  /* —— Ticket somente leitura (admin / venda encerrada) —— */
  if (somenteLeitura || !aberta) {
    return (
      <div className="vendas-ticket">
        <div className="vendas-detalhe-cabeca">
          {emPdv ? null : (
            <>
              <div className="vendas-detalhe-titulo">
                <div className="vendas-ticket-titulo-row">
                  <h2>
                    {tituloVenda(venda.tipo, venda.mesa?.numero)} · {venda.codigo}
                  </h2>
                  <span className={`vendas-badge-status ${statusClass}`}>
                    {LABEL_STATUS_VENDA[venda.status]}
                  </span>
                </div>
                <div className="sub">
                  {LABEL_TIPO[venda.tipo]}
                  {venda.clienteNome ? ` · ${venda.clienteNome}` : ''}
                </div>
              </div>
              <div className="vendas-detalhe-voltar">
                <button type="button" className="vendas-btn" onClick={onVoltar}>
                  Voltar
                </button>
              </div>
            </>
          )}
          {renderSeletorPdv()}
        </div>

        <div className="vendas-ticket-corpo">
          <div className="vendas-painel vendas-ticket-painel">
            <div className="vendas-painel-titulo">Itens e pagamentos</div>
            <div className="vendas-conta-corpo">
              {renderItensConta({
                permitirEditar: false,
                mostrarStatusPedido: venda.status === 'ABERTA',
              })}
            </div>
            {renderTotais(false)}
          </div>

          {notasDaConta.length > 0 ? (
            <details className="vendas-avancado">
              <summary>Cliente e anotações</summary>
              <div className="vendas-ticket-meta">
                {notasDaConta.map((nota) => (
                  <p key={nota.rotulo}>
                    <strong>{nota.rotulo}</strong>
                    <span>{nota.texto}</span>
                  </p>
                ))}
              </div>
            </details>
          ) : null}

          {venda.status !== 'ABERTA' && venda.pedidos.length > 0 ? (
            <details className="vendas-avancado">
              <summary>Como os pedidos andaram</summary>
              <p className="vendas-avancado-hint">
                O caminho na cozinha. A conta acima já é o que foi cobrado.
              </p>
              <ul className="vendas-andamento">
                {venda.pedidos.map((ped) => (
                  <li key={ped.id}>
                    <span>{ped.codigo}</span>
                    <span>{LABEL_STATUS_PEDIDO[ped.status]}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className={`vendas-detalhe${emPdv && !noBalcao ? ' vendas-detalhe-conta' : ''}`}>
      <div className="vendas-detalhe-cabeca">
        {emPdv ? (
          noBalcao ? null : (
            <div className="vendas-detalhe-titulo">
              <h2>{tituloVenda(venda.tipo, venda.mesa?.numero)}</h2>
              <div className="sub">
                A receber {formatarReais(venda.totais?.resto ?? venda.totais?.total ?? 0)}
              </div>
            </div>
          )
        ) : (
          <div className="vendas-detalhe-titulo">
            <div className="vendas-ticket-titulo-row">
              <h2>
                {tituloVenda(venda.tipo, venda.mesa?.numero)} · {venda.codigo}
              </h2>
              <span className={`vendas-badge-status ${statusClass}`}>
                {LABEL_STATUS_VENDA[venda.status]}
              </span>
            </div>
            <div className="sub">
              {LABEL_TIPO[venda.tipo]}
              {venda.clienteNome ? ` · ${venda.clienteNome}` : ''}
              {rascunhoItens > 0
                ? ` · ${rascunhoItens} no rascunho`
                : venda.totais.resto > 0
                  ? ` · Resta ${formatarReais(venda.totais.resto)}`
                  : ''}
            </div>
          </div>
        )}
        {emPdv ? null : (
          <div className="vendas-detalhe-voltar">
            <button type="button" className="vendas-btn" onClick={onVoltar}>
              Voltar
            </button>
          </div>
        )}
        {renderSeletorPdv()}
      </div>

      {emPdv && !noBalcao ? null : (
        <CatalogoVenda
          categorias={categorias}
          produtos={produtos}
          grupos={grupos}
          rascunho={rascunho}
          onAdicionar={adicionarAoRascunho}
        />
      )}

      <div className="vendas-conta-lado">{renderConta({})}</div>

      {mostrarContaMobile ? (
        <button
          type="button"
          className="vendas-sheet-backdrop"
          aria-label="Fechar conta"
          onClick={() => setMostrarContaMobile(false)}
        />
      ) : null}

      <div
        className={`vendas-conta-sheet${mostrarContaMobile ? ' aberta' : ''}`}
        role="dialog"
        aria-modal={mostrarContaMobile}
        aria-hidden={!mostrarContaMobile}
      >
        {renderConta({ fecharMobile: true })}
      </div>

      <div className="vendas-mobile-barra">
        <button
          type="button"
          className="vendas-mobile-barra-meta"
          onClick={() => setMostrarContaMobile((v) => !v)}
          aria-expanded={mostrarContaMobile}
        >
          <strong>{formatarReais(totalVisivel)}</strong>
          <span>
            {rascunhoItens > 0
              ? `${rascunhoItens} no rascunho · ver conta`
              : venda.totais.resto > 0
                ? `Resta ${formatarReais(venda.totais.resto)}`
                : 'Ver conta'}
          </span>
        </button>
        <div className="vendas-mobile-barra-acoes">
          {rascunho.length > 0 ? (
            <>
              <button
                type="button"
                className="vendas-btn"
                onClick={() => setMostrarContaMobile((v) => !v)}
              >
                Conta
                <em className="vendas-badge">{rascunhoItens}</em>
              </button>
              <button
                type="button"
                className="vendas-btn primario"
                disabled={enviando}
                onClick={() => void enviar()}
              >
                {enviando ? 'Enviando…' : 'Enviar'}
              </button>
            </>
          ) : venda.totais.total > 0 ? (
            <>
              <button
                type="button"
                className="vendas-btn"
                onClick={() => setMostrarContaMobile((v) => !v)}
              >
                {mostrarContaMobile ? 'Fechar' : 'Conta'}
              </button>
              {podePagar ? (
                <button
                  type="button"
                  className="vendas-btn primario"
                  disabled={enviando}
                  onClick={() => {
                    setMostrarContaMobile(false)
                    setPagarAberto(true)
                  }}
                >
                  {venda.totais.resto <= 0 ? 'Fechar' : 'Pagar'}
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="vendas-btn primario"
              onClick={() => setMostrarContaMobile((v) => !v)}
            >
              {mostrarContaMobile ? 'Fechar' : 'Conta'}
            </button>
          )}
        </div>
      </div>

      {pagarAberto && podePagar ? (
        <PagamentoVenda
          totais={venda.totais}
          formas={formas}
          enviando={enviando}
          onFechar={() => setPagarAberto(false)}
          onPagar={(body) => {
            onPagar(body)
          }}
          onFecharVenda={() => {
            onFecharVenda()
            setPagarAberto(false)
          }}
        />
      ) : null}
    </div>
  )
}
