import { useMemo, useState } from 'react'
import type { CategoriaApi } from '../../api/cardapio/categorias/tipos'
import type { GrupoExtraApi } from '../../api/cardapio/grupos-extras/tipos'
import type { ProdutoApi } from '../../api/cardapio/produtos/tipos'
import type { ItemPedidoBody } from '../../api/vendas'
import { formatarReais } from './labels'
import ModalItem from './ModalItem'

export type LinhaRascunho = ItemPedidoBody & {
  key: string
  previewNome: string
  previewPreco: number
  previewExtras?: Array<{ nome: string; quantidade: number }>
}

type Props = {
  categorias: CategoriaApi[]
  produtos: ProdutoApi[]
  grupos: GrupoExtraApi[]
  rascunho?: LinhaRascunho[]
  onAdicionar: (linha: LinhaRascunho) => void
}

function temGruposAplicaveis(produto: ProdutoApi, grupos: GrupoExtraApi[]) {
  return grupos.some(
    (g) =>
      g.status &&
      g.categoriaIds.includes(produto.categoriaId) &&
      !g.exclusoesProdutoIds.includes(produto.id) &&
      g.extras.some((e) => e.status && (e.tamanhos ?? []).some((t) => t.status)),
  )
}

export default function CatalogoVenda({
  categorias,
  produtos,
  grupos,
  rascunho = [],
  onAdicionar,
}: Props) {
  const catsAtivas = useMemo(
    () =>
      categorias
        .filter((c) => c.status)
        .sort((a, b) => a.ordem - b.ordem || a.id - b.id),
    [categorias],
  )
  const [catId, setCatId] = useState<number | 'TODAS'>('TODAS')
  const [produtoModal, setProdutoModal] = useState<ProdutoApi | null>(null)
  const [busca, setBusca] = useState('')

  const qtdPorTamanho = useMemo(() => {
    const mapa = new Map<number, number>()
    for (const l of rascunho) {
      mapa.set(l.tamanhoId, (mapa.get(l.tamanhoId) ?? 0) + (l.quantidade ?? 1))
    }
    return mapa
  }, [rascunho])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR')
    return produtos
      .filter((p) => p.status)
      .filter((p) => catId === 'TODAS' || p.categoriaId === catId)
      .filter((p) => (p.tamanhos ?? []).some((t) => t.status))
      .filter((p) => {
        if (!q) return true
        return (
          p.nome.toLocaleLowerCase('pt-BR').includes(q) ||
          (p.tamanhos ?? []).some((t) =>
            t.codigo.toLocaleLowerCase('pt-BR').includes(q),
          )
        )
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [produtos, catId, busca])

  function adicionarRapido(p: ProdutoApi) {
    const ativos = (p.tamanhos ?? []).filter((t) => t.status)
    if (ativos.length !== 1) return
    const unico = ativos[0]
    onAdicionar({
      tamanhoId: unico.id,
      quantidade: 1,
      observacao: null,
      extras: [],
      previewNome: `${p.nome}${unico.nome !== 'Único' ? ` — ${unico.nome}` : ''}`,
      previewPreco: unico.precoCentavos,
      previewExtras: [],
      key: `${unico.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    })
  }

  return (
    <div className="vendas-painel vendas-catalogo-painel">
      <div className="vendas-catalogo-sticky">
        <h3 className="vendas-painel-titulo">Cardápio</h3>
        <div className="vendas-busca-wrap">
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome ou código…"
            aria-label="Buscar produto"
          />
          {busca ? (
            <button
              type="button"
              className="vendas-busca-limpar"
              aria-label="Limpar busca"
              onClick={() => setBusca('')}
            >
              ✕
            </button>
          ) : null}
        </div>

        <div className="vendas-cats" role="tablist" aria-label="Categorias">
          <button
            type="button"
            className={`vendas-chip${catId === 'TODAS' ? ' ativa' : ''}`}
            aria-pressed={catId === 'TODAS'}
            onClick={() => setCatId('TODAS')}
          >
            Todas
          </button>
          {catsAtivas.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`vendas-chip${catId === c.id ? ' ativa' : ''}`}
              aria-pressed={catId === c.id}
              onClick={() => setCatId(c.id)}
            >
              {c.nome}
            </button>
          ))}
        </div>
      </div>

      {filtrados.length === 0 ? (
        <p className="vendas-vazio vendas-vazio-inline">
          Nenhum produto neste filtro.
        </p>
      ) : (
        <div className="vendas-grade">
          {filtrados.map((p) => {
            const ativos = (p.tamanhos ?? []).filter((t) => t.status)
            const menorPreco = ativos.length
              ? Math.min(...ativos.map((t) => t.precoCentavos))
              : 0
            const qtdNoRascunho = ativos.reduce(
              (s, t) => s + (qtdPorTamanho.get(t.id) ?? 0),
              0,
            )
            const podeRapido =
              ativos.length === 1 && !temGruposAplicaveis(p, grupos)

            return (
              <div
                key={p.id}
                className={`vendas-produto-card${qtdNoRascunho > 0 ? ' no-rascunho' : ''}`}
              >
                <button
                  type="button"
                  className="vendas-produto"
                  onClick={() => setProdutoModal(p)}
                >
                  <div className="vendas-produto-topo">
                    <strong>{p.nome}</strong>
                    {qtdNoRascunho > 0 ? (
                      <span
                        className="vendas-produto-badge"
                        aria-label={`${qtdNoRascunho} no rascunho`}
                      >
                        {qtdNoRascunho}×
                      </span>
                    ) : null}
                  </div>
                  <span className="vendas-produto-preco">
                    {ativos.length > 1
                      ? `a partir de ${formatarReais(menorPreco)}`
                      : formatarReais(menorPreco)}
                  </span>
                  {ativos.length > 1 ? (
                    <span className="vendas-produto-hint">
                      {ativos.length} tamanhos
                    </span>
                  ) : null}
                </button>
                {podeRapido ? (
                  <button
                    type="button"
                    className="vendas-produto-rapido"
                    aria-label={`Adicionar 1 ${p.nome} rápido`}
                    title="Adicionar +1 no rascunho"
                    onClick={() => adicionarRapido(p)}
                  >
                    +
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      {produtoModal ? (
        <ModalItem
          produto={produtoModal}
          grupos={grupos}
          onFechar={() => setProdutoModal(null)}
          onConfirmar={(item) => {
            onAdicionar({
              ...item,
              previewExtras: item.previewExtras ?? [],
              key: `${item.tamanhoId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            })
            setProdutoModal(null)
          }}
        />
      ) : null}
    </div>
  )
}
