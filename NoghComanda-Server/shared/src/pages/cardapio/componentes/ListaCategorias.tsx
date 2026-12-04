import type { RefObject } from 'react'
import PrecosChips from './PrecosChips'
import type {
  Categoria,
  DragAlvo,
  Item,
  ItemTipo,
  VistaItens,
} from '../tipos'
import './ListaCategorias.css'

export type ListaCategoriasProps = {
  carregando: boolean
  erro: string
  apiBase: string
  categorias: Categoria[]
  categoriaAberta: string | null
  onToggleCategoriaAberta: (categoriaId: string) => void
  arrastando: DragAlvo | null
  vistaItens: VistaItens
  menuItemAberto: string | null
  onMenuItemAberto: (id: string | null) => void
  menuRef: RefObject<HTMLDivElement | null>
  onRecarregar: () => void
  onAbrirModalCategoria: () => void
  onDragStart: (alvo: DragAlvo) => void
  onDragEnd: () => void
  onDropCategoria: (destinoId: string) => void
  onDropItem: (categoriaId: string, destinoId: string) => void
  onAbrirModalProduto: (tipo: ItemTipo, categoriaId: string) => void
  onAlternarPausaCategoria: (categoriaId: string) => void
  onAbrirModalCategoriaEditar: (categoria: Categoria) => void
  onExcluirCategoria: (categoriaId: string) => void
  onAlternarPausaTamanhoItem: (
    categoriaId: string,
    itemId: string,
    tamanhoId: string,
  ) => void
  onAlternarPausaItem: (categoriaId: string, itemId: string) => void
  onAbrirModalProdutoEditar: (categoriaId: string, item: Item) => void
  onExcluirItem: (categoriaId: string, itemId: string) => void
}

export default function ListaCategorias({
  carregando,
  erro,
  apiBase,
  categorias,
  categoriaAberta,
  onToggleCategoriaAberta,
  arrastando,
  vistaItens,
  menuItemAberto,
  onMenuItemAberto,
  menuRef,
  onRecarregar,
  onAbrirModalCategoria,
  onDragStart,
  onDragEnd,
  onDropCategoria,
  onDropItem,
  onAbrirModalProduto,
  onAlternarPausaCategoria,
  onAbrirModalCategoriaEditar,
  onExcluirCategoria,
  onAlternarPausaTamanhoItem,
  onAlternarPausaItem,
  onAbrirModalProdutoEditar,
  onExcluirItem,
}: ListaCategoriasProps) {
  if (carregando) {
    return (
      <div className="cardapio-vazio">
        <h2>Carregando categorias…</h2>
        <p>Buscando dados em {apiBase}/categorias.</p>
      </div>
    )
  }

  if (erro && categorias.length === 0) {
    return (
      <div className="cardapio-vazio">
        <h2>Não foi possível carregar</h2>
        <p>{erro}</p>
        <button type="button" className="btn btn-pri" onClick={onRecarregar}>
          Tentar de novo
        </button>
      </div>
    )
  }

  if (categorias.length === 0) {
    return (
      <div className="cardapio-vazio">
        <h2>Nenhuma categoria ainda</h2>
        <p>
          Comece criando uma categoria para organizar lanches, bebidas e combos.
        </p>
        <button
          type="button"
          className="btn btn-pri"
          onClick={onAbrirModalCategoria}
        >
          Criar primeira categoria
        </button>
      </div>
    )
  }

  return (
    <>
      {erro ? (
        <p className="cardapio-aviso-acao" role="alert">
          {erro}
          <button type="button" className="btn" onClick={onRecarregar}>
            Recarregar
          </button>
        </p>
      ) : null}
    <ul className="categorias-lista">
      {categorias.map((categoria) => {
        const aberta = categoriaAberta === categoria.id
        const arrastandoEsta =
          arrastando?.tipo === 'categoria' && arrastando.id === categoria.id

        return (
          <li
            key={categoria.id}
            className={`categoria-bloco${aberta ? ' aberta' : ''}${arrastandoEsta ? ' arrastando' : ''}${categoria.pausado ? ' pausado' : ''}`}
            onDragOver={(e) => {
              if (arrastando?.tipo === 'categoria') e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              onDropCategoria(categoria.id)
            }}
          >
            <div className="categoria-linha">
              <button
                type="button"
                className="drag-handle"
                draggable
                aria-label={`Mover categoria ${categoria.nome}`}
                title="Segure e arraste para reordenar"
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  onDragStart({ tipo: 'categoria', id: categoria.id })
                }}
                onDragEnd={onDragEnd}
              >
                <span aria-hidden="true">⠿</span>
              </button>

              <button
                type="button"
                className="categoria-toggle"
                aria-expanded={aberta}
                onClick={() => onToggleCategoriaAberta(categoria.id)}
              >
                <span className="categoria-seta" aria-hidden="true">
                  ▸
                </span>
                <span className="categoria-nome">{categoria.nome}</span>
                <span className="tag">
                  {categoria.itens.length}{' '}
                  {categoria.itens.length === 1 ? 'item' : 'itens'}
                </span>
                {categoria.pausado ? (
                  <span className="badge-pausado">Pausada</span>
                ) : null}
              </button>

              <div className="categoria-acoes">
                <span className="categoria-acoes-criar">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onAbrirModalProduto('combo', categoria.id)}
                  >
                    + Combo
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => onAbrirModalProduto('item', categoria.id)}
                  >
                    + Item
                  </button>
                </span>
                <button
                  type="button"
                  className={`btn btn-pausa${categoria.pausado ? ' ativo' : ''}`}
                  onClick={() => onAlternarPausaCategoria(categoria.id)}
                >
                  {categoria.pausado ? 'Despausar' : 'Pausar'}
                </button>
                <div
                  className="item-menu"
                  ref={
                    menuItemAberto === `cat:${categoria.id}`
                      ? menuRef
                      : undefined
                  }
                >
                  <button
                    type="button"
                    className="btn-mais"
                    aria-label={`Mais ações de ${categoria.nome}`}
                    aria-expanded={menuItemAberto === `cat:${categoria.id}`}
                    onClick={() =>
                      onMenuItemAberto(
                        menuItemAberto === `cat:${categoria.id}`
                          ? null
                          : `cat:${categoria.id}`,
                      )
                    }
                  >
                    <span aria-hidden="true">⋮</span>
                  </button>
                  {menuItemAberto === `cat:${categoria.id}` ? (
                    <div className="item-menu-painel" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="item-menu-acao"
                        onClick={() => onAbrirModalCategoriaEditar(categoria)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="item-menu-acao perigo"
                        onClick={() => {
                          onMenuItemAberto(null)
                          onExcluirCategoria(categoria.id)
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {aberta ? (
              <ul
                className={
                  vistaItens === 'cards' ? 'itens-grade' : 'itens-lista'
                }
              >
                {categoria.itens.length === 0 ? (
                  <li className="item-vazio">Nenhum item nesta categoria.</li>
                ) : (
                  categoria.itens.map((item) => {
                    const arrastandoItem =
                      arrastando?.tipo === 'item' && arrastando.id === item.id
                    const menuAberto = menuItemAberto === item.id

                    return (
                      <li
                        key={item.id}
                        className={`item-linha${vistaItens === 'cards' ? ' item-card' : ''}${arrastandoItem ? ' arrastando' : ''}${item.pausado ? ' pausado' : ''}`}
                        onDragOver={(e) => {
                          if (
                            arrastando?.tipo === 'item' &&
                            arrastando.categoriaId === categoria.id
                          ) {
                            e.preventDefault()
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          onDropItem(categoria.id, item.id)
                        }}
                      >
                        <button
                          type="button"
                          className="drag-handle"
                          draggable
                          aria-label={`Mover ${item.nome}`}
                          title="Segure e arraste para reordenar"
                          onDragStart={(e) => {
                            e.stopPropagation()
                            e.dataTransfer.effectAllowed = 'move'
                            onDragStart({
                              tipo: 'item',
                              categoriaId: categoria.id,
                              id: item.id,
                            })
                          }}
                          onDragEnd={onDragEnd}
                        >
                          <span aria-hidden="true">⠿</span>
                        </button>

                        <div
                          className="item-foto"
                          aria-label={`Foto de ${item.nome}`}
                          role="img"
                        >
                          {item.fotoUrl ? (
                            <img src={item.fotoUrl} alt="" />
                          ) : (
                            <span
                              className="item-foto-placeholder"
                              aria-hidden="true"
                            >
                              +
                            </span>
                          )}
                        </div>

                        <div className="item-info">
                          <div className="item-textos">
                            <div className="item-topo">
                              <span className="item-nome">{item.nome}</span>
                              <div className="item-badges">
                                {item.tipo === 'combo' ? (
                                  <span className="badge-combo">Combo</span>
                                ) : null}
                                {item.estoque?.selo === 'sem_ficha' ? (
                                  <span
                                    className="badge-sem-ficha"
                                    title="Sem ficha técnica — venda não baixa estoque"
                                  >
                                    sem ficha
                                  </span>
                                ) : null}
                                {item.estoque?.selo === 'estoque_ok' ? (
                                  <span
                                    className="badge-estoque-ok"
                                    title="Revenda ligada ao estoque"
                                  >
                                    estoque ok
                                  </span>
                                ) : null}
                                {item.estoque?.selo === 'com_ficha' ||
                                item.estoque?.selo === 'parcial' ? (
                                  <span
                                    className="badge-com-ficha"
                                    title={item.estoque.label}
                                  >
                                    {item.estoque.label}
                                  </span>
                                ) : null}
                                {item.estoque?.saldoLabel ? (
                                  <span
                                    className="badge-saldo-estoque"
                                    title="Saldo real no estoque (item ligado)"
                                  >
                                    {item.estoque.saldoLabel}
                                  </span>
                                ) : null}
                                {item.pausado ? (
                                  <span className="badge-pausado">Pausado</span>
                                ) : null}
                                <span
                                  className="item-modo"
                                  title={
                                    item.modo === 'preparo'
                                      ? 'Exige preparo'
                                      : 'Pronto p/ venda'
                                  }
                                >
                                  <span
                                    className={`item-modo-dot ${item.modo === 'preparo' ? 'preparo' : 'pronto'}`}
                                    aria-hidden="true"
                                  />
                                  {item.modo === 'preparo'
                                    ? 'Preparo'
                                    : 'Pronto'}
                                </span>
                              </div>
                            </div>
                            <p
                              className={`item-descricao${item.descricao ? '' : ' vazio'}`}
                            >
                              {item.descricao || 'Sem descrição'}
                            </p>
                          </div>
                        </div>

                        <PrecosChips
                          tamanhos={item.tamanhos}
                          onTogglePausa={(tamanhoId) =>
                            onAlternarPausaTamanhoItem(
                              categoria.id,
                              item.id,
                              tamanhoId,
                            )
                          }
                        />

                        <div className="item-rodape">
                          <span
                            className="item-modo item-rodape-meta"
                            title={
                              item.modo === 'preparo'
                                ? 'Exige preparo'
                                : 'Pronto p/ venda'
                            }
                          >
                            <span
                              className={`item-modo-dot ${item.modo === 'preparo' ? 'preparo' : 'pronto'}`}
                              aria-hidden="true"
                            />
                            {item.modo === 'preparo' ? 'Preparo' : 'Pronto'}
                          </span>
                          <button
                            type="button"
                            className={`btn btn-pausa${item.pausado ? ' ativo' : ''}`}
                            onClick={() =>
                              onAlternarPausaItem(categoria.id, item.id)
                            }
                          >
                            {item.pausado ? 'Despausar' : 'Pausar'}
                          </button>
                        </div>

                        <div
                          className="item-menu"
                          ref={menuAberto ? menuRef : undefined}
                        >
                          <button
                            type="button"
                            className="btn-mais"
                            aria-label={`Mais ações de ${item.nome}`}
                            aria-expanded={menuAberto}
                            onClick={() =>
                              onMenuItemAberto(
                                menuItemAberto === item.id ? null : item.id,
                              )
                            }
                          >
                            <span aria-hidden="true">⋮</span>
                          </button>
                          {menuAberto ? (
                            <div className="item-menu-painel" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                className="item-menu-acao"
                                onClick={() =>
                                  onAbrirModalProdutoEditar(categoria.id, item)
                                }
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="item-menu-acao perigo"
                                onClick={() => {
                                  onMenuItemAberto(null)
                                  onExcluirItem(categoria.id, item.id)
                                }}
                              >
                                Excluir
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </li>
                    )
                  })
                )}
              </ul>
            ) : null}
          </li>
        )
      })}
    </ul>
    </>
  )
}