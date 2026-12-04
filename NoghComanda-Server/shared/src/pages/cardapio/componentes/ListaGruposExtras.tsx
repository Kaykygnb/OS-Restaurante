import type { RefObject } from 'react'
import PrecosChips from './PrecosChips'
import type { Adicional, GrupoExtras, TipoExtra, VistaItens } from '../tipos'
import './ListaGruposExtras.css'

export type ListaGruposExtrasProps = {
  abaExtras: TipoExtra
  carregando: boolean
  erro: string
  grupos: GrupoExtras[]
  rotuloExtras: string
  rotuloExtra: string
  grupoAberto: string | null
  onToggleGrupoAberto: (grupoId: string) => void
  vistaItens: VistaItens
  menuItemAberto: string | null
  onMenuItemAberto: (id: string | null) => void
  menuRef: RefObject<HTMLDivElement | null>
  nomeCategoria: (id: string) => string
  buscarNomeProduto: (id: string) => string
  onRecarregar: () => void
  onAbrirModalGrupoCriar: () => void
  onAbrirModalExtraCriar: (grupoId: string) => void
  onAlternarPausaGrupo: (grupoId: string) => void
  onAbrirModalGrupoEditar: (grupo: GrupoExtras) => void
  onExcluirGrupo: (grupoId: string) => void
  onAlternarPausaTamanhoExtra: (
    grupoId: string,
    itemId: string,
    tamanhoId: string,
  ) => void
  onAlternarPausaItemExtra: (grupoId: string, itemId: string) => void
  onAbrirModalExtraEditar: (grupoId: string, item: Adicional) => void
  onExcluirItemExtra: (grupoId: string, itemId: string) => void
}

export default function ListaGruposExtras({
  abaExtras,
  carregando,
  erro,
  grupos,
  rotuloExtras,
  rotuloExtra,
  grupoAberto,
  onToggleGrupoAberto,
  vistaItens,
  menuItemAberto,
  onMenuItemAberto,
  menuRef,
  nomeCategoria,
  buscarNomeProduto,
  onRecarregar,
  onAbrirModalGrupoCriar,
  onAbrirModalExtraCriar,
  onAlternarPausaGrupo,
  onAbrirModalGrupoEditar,
  onExcluirGrupo,
  onAlternarPausaTamanhoExtra,
  onAlternarPausaItemExtra,
  onAbrirModalExtraEditar,
  onExcluirItemExtra,
}: ListaGruposExtrasProps) {
  if (carregando) {
    return (
      <div className="cardapio-vazio">
        <h2>Carregando {rotuloExtras}…</h2>
      </div>
    )
  }

  if (erro && grupos.length === 0) {
    return (
      <div className="cardapio-vazio" role="alert">
        <h2>Erro ao carregar</h2>
        <p>{erro}</p>
        <button type="button" className="btn btn-pri" onClick={onRecarregar}>
          Tentar de novo
        </button>
      </div>
    )
  }

  if (grupos.length === 0) {
    return (
      <div className="cardapio-vazio">
        <h2>Nenhum grupo ainda</h2>
        <p>Crie um grupo para organizar {rotuloExtras} por categoria.</p>
        <button
          type="button"
          className="btn btn-pri"
          onClick={onAbrirModalGrupoCriar}
        >
          Criar primeiro grupo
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
      {grupos.map((grupo) => {
        const aberto = grupoAberto === grupo.id
        const menuGrupoId = `${abaExtras}:grupo:${grupo.id}`
        return (
          <li
            key={grupo.id}
            className={`categoria-bloco${aberto ? ' aberta' : ''}${grupo.pausado ? ' pausado' : ''}`}
          >
            <div className="categoria-linha">
              <button
                type="button"
                className="drag-handle"
                draggable
                aria-label={`Mover grupo ${grupo.nome}`}
                title="Segure e arraste para reordenar"
              >
                <span aria-hidden="true">⠿</span>
              </button>

              <button
                type="button"
                className="categoria-toggle"
                aria-expanded={aberto}
                onClick={() => onToggleGrupoAberto(grupo.id)}
              >
                <span className="categoria-seta" aria-hidden="true">
                  ▸
                </span>
                <span className="categoria-nome">{grupo.nome}</span>
                <span className="tag">
                  {grupo.itens.length}{' '}
                  {grupo.itens.length === 1 ? 'item' : 'itens'}
                </span>
                <span
                  className="tag tag-limites"
                  title="Mín. / máx. de escolhas do grupo"
                >
                  {grupo.minEscolhas}–{grupo.maxEscolhas}
                </span>
                {grupo.pausado ? (
                  <span className="badge-pausado">Pausado</span>
                ) : null}
              </button>

              <div className="categoria-acoes">
                <span className="categoria-acoes-criar">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onAbrirModalGrupoEditar(grupo)}
                    title={`Em: ${grupo.categoriaIds.map((id) => nomeCategoria(id)).join(', ') || '—'} · Exceto: ${grupo.exclusoesProdutoIds.map((id) => buscarNomeProduto(id)).join(', ') || 'nenhuma'}`}
                  >
                    Vínculos ({grupo.categoriaIds.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => onAbrirModalExtraCriar(grupo.id)}
                  >
                    + {rotuloExtra.charAt(0).toUpperCase() + rotuloExtra.slice(1)}
                  </button>
                </span>
                <button
                  type="button"
                  className={`btn btn-pausa${grupo.pausado ? ' ativo' : ''}`}
                  onClick={() => onAlternarPausaGrupo(grupo.id)}
                >
                  {grupo.pausado ? 'Despausar' : 'Pausar'}
                </button>
                <div
                  className="item-menu"
                  ref={menuItemAberto === menuGrupoId ? menuRef : undefined}
                >
                  <button
                    type="button"
                    className="btn-mais"
                    aria-label={`Mais ações de ${grupo.nome}`}
                    aria-expanded={menuItemAberto === menuGrupoId}
                    onClick={() =>
                      onMenuItemAberto(
                        menuItemAberto === menuGrupoId ? null : menuGrupoId,
                      )
                    }
                  >
                    <span aria-hidden="true">⋮</span>
                  </button>
                  {menuItemAberto === menuGrupoId ? (
                    <div className="item-menu-painel" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="item-menu-acao"
                        onClick={() => onAbrirModalGrupoEditar(grupo)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="item-menu-acao perigo"
                        onClick={() => {
                          onMenuItemAberto(null)
                          onExcluirGrupo(grupo.id)
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {aberto ? (
              <ul
                className={
                  vistaItens === 'cards' ? 'itens-grade' : 'itens-lista'
                }
              >
                {grupo.itens.length === 0 ? (
                  <li className="item-vazio">
                    Nenhum {rotuloExtra} neste grupo.
                  </li>
                ) : (
                  grupo.itens.map((item) => {
                    const menuAberto = menuItemAberto === item.id
                    return (
                      <li
                        key={item.id}
                        className={`item-linha${vistaItens === 'cards' ? ' item-card' : ''}${item.pausado ? ' pausado' : ''}`}
                      >
                        <button
                          type="button"
                          className="drag-handle"
                          draggable
                          aria-label={`Mover ${item.nome}`}
                          title="Segure e arraste para reordenar"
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
                              <span
                                className="tag tag-limites"
                                title="Mín. / máx. por item"
                              >
                                {item.minEscolhas}–{item.maxEscolhas}
                              </span>
                              {item.pausado ? (
                                <div className="item-badges">
                                  <span className="badge-pausado">Pausado</span>
                                </div>
                              ) : null}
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
                            onAlternarPausaTamanhoExtra(
                              grupo.id,
                              item.id,
                              tamanhoId,
                            )
                          }
                        />

                        <div className="item-rodape">
                          <span
                            className="item-modo item-rodape-meta"
                            title="Mín. / máx. por item"
                          >
                            {item.minEscolhas}–{item.maxEscolhas} por item
                          </span>
                          <button
                            type="button"
                            className={`btn btn-pausa${item.pausado ? ' ativo' : ''}`}
                            onClick={() =>
                              onAlternarPausaItemExtra(grupo.id, item.id)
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
                                  onAbrirModalExtraEditar(grupo.id, item)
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
                                  onExcluirItemExtra(grupo.id, item.id)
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