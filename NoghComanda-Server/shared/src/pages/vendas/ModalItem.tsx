import { useEffect, useMemo, useState } from 'react'
import type { GrupoExtraApi } from '../../api/cardapio/grupos-extras/tipos'
import type { ProdutoApi, TamanhoApi } from '../../api/cardapio/produtos/tipos'
import type { ItemPedidoBody } from '../../api/vendas'
import { formatarReais } from './labels'

type Props = {
  produto: ProdutoApi
  grupos: GrupoExtraApi[]
  onFechar: () => void
  onConfirmar: (
    item: ItemPedidoBody & {
      previewNome: string
      previewPreco: number
      previewExtras: Array<{ nome: string; quantidade: number }>
    },
  ) => void
}

function gruposDoProduto(produto: ProdutoApi, todos: GrupoExtraApi[]) {
  return todos
    .filter((g) => g.status)
    .filter((g) => g.categoriaIds.includes(produto.categoriaId))
    .filter((g) => !g.exclusoesProdutoIds.includes(produto.id))
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id)
}

export default function ModalItem({
  produto,
  grupos,
  onFechar,
  onConfirmar,
}: Props) {
  const tamanhos = useMemo(
    () => (produto.tamanhos ?? []).filter((t) => t.status),
    [produto.tamanhos],
  )
  const gruposAplicaveis = useMemo(
    () => gruposDoProduto(produto, grupos),
    [produto, grupos],
  )

  const [tamanho, setTamanho] = useState<TamanhoApi | null>(
    tamanhos.length === 1 ? tamanhos[0] : null,
  )
  const [qtd, setQtd] = useState(1)
  const [obs, setObs] = useState('')
  /** chave: `${grupoId}:${extraId}` → tamanhoExtraId + quantidade */
  const [escolhas, setEscolhas] = useState<
    Record<
      string,
      { tamanhoExtraId: number; quantidade: number; preco: number; nome: string }
    >
  >({})
  const [erro, setErro] = useState('')

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onFechar()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [onFechar])

  function totalEscolhasGrupo(grupoId: number) {
    return Object.entries(escolhas).reduce((s, [k, v]) => {
      if (k.startsWith(`${grupoId}:`)) return s + v.quantidade
      return s
    }, 0)
  }

  function setExtraQtd(
    grupoId: number,
    extraId: number,
    tamanhoExtraId: number,
    nome: string,
    preco: number,
    novaQtd: number,
    maxItem: number,
    maxGrupo: number,
  ) {
    const key = `${grupoId}:${extraId}`
    const atualGrupoSemEste =
      totalEscolhasGrupo(grupoId) - (escolhas[key]?.quantidade ?? 0)
    const limitada = Math.max(
      0,
      Math.min(novaQtd, maxItem, maxGrupo - atualGrupoSemEste),
    )
    setEscolhas((prev) => {
      const next = { ...prev }
      if (limitada <= 0) {
        delete next[key]
      } else {
        next[key] = {
          tamanhoExtraId,
          quantidade: limitada,
          preco,
          nome,
        }
      }
      return next
    })
    if (erro) setErro('')
  }

  function validar(): string | null {
    if (!tamanho) return 'Escolha um tamanho'
    for (const g of gruposAplicaveis) {
      const total = totalEscolhasGrupo(g.id)
      if (total < g.minEscolhas) {
        return `Escolha ao menos ${g.minEscolhas} em "${g.nome}"`
      }
      if (total > g.maxEscolhas) {
        return `No máximo ${g.maxEscolhas} em "${g.nome}"`
      }
      for (const extra of g.extras.filter((e) => e.status)) {
        const key = `${g.id}:${extra.id}`
        const q = escolhas[key]?.quantidade ?? 0
        if (q < extra.minEscolhas) {
          return `Mínimo ${extra.minEscolhas} de "${extra.nome}"`
        }
        if (q > extra.maxEscolhas) {
          return `Máximo ${extra.maxEscolhas} de "${extra.nome}"`
        }
      }
    }
    return null
  }

  function confirmar() {
    const msg = validar()
    if (msg) {
      setErro(msg)
      return
    }
    if (!tamanho) return

    const extrasList = Object.values(escolhas)
    const extrasPreco = extrasList.reduce(
      (s, e) => s + e.preco * e.quantidade,
      0,
    )
    const unitario = tamanho.precoCentavos + extrasPreco

    onConfirmar({
      tamanhoId: tamanho.id,
      quantidade: qtd,
      observacao: obs.trim() || null,
      extras: extrasList.map((e) => ({
        tamanhoExtraId: e.tamanhoExtraId,
        quantidade: e.quantidade,
      })),
      previewNome: `${produto.nome}${tamanho.nome !== 'Único' ? ` — ${tamanho.nome}` : ''}`,
      previewPreco: unitario,
      previewExtras: extrasList.map((e) => ({
        nome: e.nome,
        quantidade: e.quantidade,
      })),
    })
  }

  const extrasList = Object.values(escolhas)
  const extrasPreview = extrasList.reduce(
    (s, e) => s + e.preco * e.quantidade,
    0,
  )
  const unitario = (tamanho?.precoCentavos ?? 0) + extrasPreview
  const temExtras = extrasList.length > 0
  const extrasPorUnidade = extrasList.reduce((s, e) => s + e.quantidade, 0)

  return (
    <div
      className="vendas-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-item-titulo"
      onClick={onFechar}
    >
      <div className="vendas-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vendas-modal-alca" aria-hidden="true" />
        <div className="vendas-modal-cabeca">
          <div>
            <h3 id="modal-item-titulo">{produto.nome}</h3>
            <p className="sub">
              {produto.descricao || 'Escolha tamanho e extras'}
            </p>
          </div>
          <button
            type="button"
            className="vendas-modal-fechar"
            aria-label="Fechar"
            onClick={onFechar}
          >
            ✕
          </button>
        </div>

        <div className="vendas-modal-corpo">
          <div className="vendas-campo">
            <span className="vendas-label-inline">
              {produto.tipo === 'COMBO' ? 'Preço / tamanho' : 'Tamanho'}
            </span>
            <div className="vendas-opcoes">
              {tamanhos.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`vendas-opcao${tamanho?.id === t.id ? ' ativa' : ''}`}
                  aria-pressed={tamanho?.id === t.id}
                  onClick={() => {
                    setTamanho(t)
                    if (erro) setErro('')
                  }}
                >
                  <span>{t.nome}</span>
                  <strong>{formatarReais(t.precoCentavos)}</strong>
                </button>
              ))}
            </div>
          </div>

          {gruposAplicaveis.map((g) => (
            <div key={g.id} className="vendas-grupo">
              <h4>
                {g.nome}{' '}
                <span className="hint">
                  ({g.tipo === 'ADICIONAL' ? 'adicional' : 'complemento'}
                  {g.minEscolhas > 0 ? ` · min ${g.minEscolhas}` : ''}
                  {` · máx ${g.maxEscolhas}`})
                </span>
              </h4>
              {g.extras
                .filter((e) => e.status)
                .sort((a, b) => a.ordem - b.ordem)
                .map((extra) => {
                  const tamanhosEx = (extra.tamanhos ?? []).filter(
                    (t) => t.status,
                  )
                  const te = tamanhosEx[0]
                  if (!te) return null
                  const key = `${g.id}:${extra.id}`
                  const atual = escolhas[key]?.quantidade ?? 0
                  return (
                    <div key={extra.id} className="vendas-extra-linha">
                      <div className="vendas-extra-info">
                        <strong>{extra.nome}</strong>
                        {tamanhosEx.length > 1 ? (
                          <div className="vendas-extra-select-wrap">
                            <select
                              className="vendas-extra-select"
                              value={escolhas[key]?.tamanhoExtraId ?? te.id}
                              onChange={(e) => {
                                const id = Number(e.target.value)
                                const escolhido = tamanhosEx.find(
                                  (t) => t.id === id,
                                )
                                if (!escolhido) return
                                setExtraQtd(
                                  g.id,
                                  extra.id,
                                  escolhido.id,
                                  `${extra.nome} (${escolhido.nome})`,
                                  escolhido.precoCentavos,
                                  Math.max(1, atual),
                                  extra.maxEscolhas,
                                  g.maxEscolhas,
                                )
                              }}
                            >
                              {tamanhosEx.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.nome} · {formatarReais(t.precoCentavos)}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <small className="vendas-extra-preco">
                            {formatarReais(te.precoCentavos)}
                          </small>
                        )}
                        {atual > 1 ? (
                          <p className="vendas-aviso-mini">
                            {atual}× nesta unidade
                            {qtd > 1
                              ? ` · ${atual * qtd}× no total da linha`
                              : ''}
                          </p>
                        ) : null}
                      </div>
                      <div className="vendas-qtd">
                        <button
                          type="button"
                          aria-label={`Diminuir ${extra.nome}`}
                          disabled={atual <= 0}
                          onClick={() => {
                            const tid = escolhas[key]?.tamanhoExtraId ?? te.id
                            const preco =
                              tamanhosEx.find((t) => t.id === tid)
                                ?.precoCentavos ?? te.precoCentavos
                            setExtraQtd(
                              g.id,
                              extra.id,
                              tid,
                              tamanhosEx.length > 1
                                ? `${extra.nome} (${tamanhosEx.find((t) => t.id === tid)?.nome})`
                                : extra.nome,
                              preco,
                              atual - 1,
                              extra.maxEscolhas,
                              g.maxEscolhas,
                            )
                          }}
                        >
                          −
                        </button>
                        <span className="vendas-qtd-val">{atual}</span>
                        <button
                          type="button"
                          aria-label={`Aumentar ${extra.nome}`}
                          onClick={() => {
                            const tid = escolhas[key]?.tamanhoExtraId ?? te.id
                            const preco =
                              tamanhosEx.find((t) => t.id === tid)
                                ?.precoCentavos ?? te.precoCentavos
                            setExtraQtd(
                              g.id,
                              extra.id,
                              tid,
                              tamanhosEx.length > 1
                                ? `${extra.nome} (${tamanhosEx.find((t) => t.id === tid)?.nome})`
                                : extra.nome,
                              preco,
                              atual + 1,
                              extra.maxEscolhas,
                              g.maxEscolhas,
                            )
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )
                })}
            </div>
          ))}

          <div className="vendas-campo">
            <label htmlFor="item-obs">Observação do item</label>
            <textarea
              id="item-obs"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              rows={2}
              placeholder="Ex.: sem cebola, bem passado, aparte…"
            />
          </div>

          <div
            className="vendas-extra-linha"
            style={{ border: 0, marginTop: 4 }}
          >
            <strong>Quantidade</strong>
            <div className="vendas-qtd">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={qtd <= 1}
                onClick={() => setQtd((n) => Math.max(1, n - 1))}
              >
                −
              </button>
              <span className="vendas-qtd-val">{qtd}</span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQtd((n) => n + 1)}
              >
                +
              </button>
            </div>
          </div>

          {qtd > 1 && tamanho ? (
            <div className="vendas-aviso-qtd" role="status">
              <strong>
                {qtd}× {tamanho.nome}
              </strong>
              <span>
                Todas as unidades iguais
                {temExtras
                  ? ` — cada uma com ${extrasPorUnidade} extra(s) selecionado(s)`
                  : ''}
                .
              </span>
              {temExtras ? (
                <span className="vendas-aviso-qtd-detalhe">
                  Na conta: extras × {qtd} (cobrados por unidade).
                </span>
              ) : null}
            </div>
          ) : null}

          {erro ? (
            <p className="vendas-erro" role="alert" style={{ marginTop: 10 }}>
              {erro}
            </p>
          ) : null}
        </div>

        <div className="vendas-modal-rodape">
          <button type="button" className="vendas-btn" onClick={onFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="vendas-btn primario"
            onClick={confirmar}
            disabled={!tamanho}
          >
            Adicionar · {formatarReais(unitario * qtd)}
          </button>
        </div>
      </div>
    </div>
  )
}
