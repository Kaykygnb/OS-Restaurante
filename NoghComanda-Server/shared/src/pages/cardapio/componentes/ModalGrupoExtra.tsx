import type { RefObject } from 'react'
import type { Categoria, ModalGrupo } from '../tipos'
import TamanhosPadraoEditor from './TamanhosPadraoEditor'
import './ModalGrupoExtra.css'

export type ProdutoExclusaoOpcao = {
  id: string
  nome: string
  categoriaId: string
}

type Props = {
  modal: ModalGrupo
  nome: string
  min: string
  max: string
  tamanhosPadrao: string[]
  categoriasSelecionadas: string[]
  exclusoesSelecionadas: string[]
  categorias: Categoria[]
  produtosParaExclusao: ProdutoExclusaoOpcao[]
  erro: string
  salvando: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onFechar: () => void
  onSubmit: (e: React.FormEvent) => void
  onNomeChange: (valor: string) => void
  onMinChange: (valor: string) => void
  onMaxChange: (valor: string) => void
  onTamanhosPadraoChange: (valores: string[]) => void
  onToggleCategoria: (categoriaId: string) => void
  onToggleExclusao: (produtoId: string) => void
}

export default function ModalGrupoExtra({
  modal,
  nome,
  min,
  max,
  tamanhosPadrao,
  categoriasSelecionadas,
  exclusoesSelecionadas,
  categorias,
  produtosParaExclusao,
  erro,
  salvando,
  inputRef,
  onFechar,
  onSubmit,
  onNomeChange,
  onMinChange,
  onMaxChange,
  onTamanhosPadraoChange,
  onToggleCategoria,
  onToggleExclusao,
}: Props) {
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      <form
        className="modal-painel modal-painel-largo"
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-grupo-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-grupo-titulo">
            {modal.modo === 'criar' ? 'Novo grupo' : 'Editar grupo'} de{' '}
            {modal.tipo === 'complementos' ? 'complementos' : 'adicionais'}
          </h2>
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            aria-label="Fechar"
          >
            Fechar
          </button>
        </header>

        <label className="fld">
          <span>Nome</span>
          <input
            ref={inputRef}
            value={nome}
            onChange={(e) => onNomeChange(e.target.value)}
            placeholder={
              modal.tipo === 'complementos' ? 'Ex: Molhos' : 'Ex: Recheios'
            }
            maxLength={60}
            disabled={salvando}
          />
        </label>

        <div className="limites-linha">
          <label className="fld">
            <span>Mín. escolhas</span>
            <input
              inputMode="numeric"
              value={min}
              onChange={(e) => onMinChange(e.target.value)}
              disabled={salvando}
            />
          </label>
          <label className="fld">
            <span>Máx. escolhas</span>
            <input
              inputMode="numeric"
              value={max}
              onChange={(e) => onMaxChange(e.target.value)}
              disabled={salvando}
            />
          </label>
        </div>

        <TamanhosPadraoEditor
          valores={tamanhosPadrao}
          disabled={salvando}
          onChange={onTamanhosPadraoChange}
        />

        <fieldset className="fld-check-grupo">
          <legend>Categorias vinculadas</legend>
          {categorias.length === 0 ? (
            <p className="modal-hint">Nenhuma categoria cadastrada.</p>
          ) : (
            <div className="check-lista">
              {categorias.map((cat) => {
                const marcado = categoriasSelecionadas.includes(cat.id)
                return (
                  <label key={cat.id} className="check-item">
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => onToggleCategoria(cat.id)}
                    />
                    <span>{cat.nome}</span>
                  </label>
                )
              })}
            </div>
          )}
        </fieldset>

        <fieldset className="fld-check-grupo">
          <legend>Exclusões de produto</legend>
          {produtosParaExclusao.length === 0 ? (
            <p className="modal-hint">Nenhum produto cadastrado.</p>
          ) : (
            <div className="check-lista">
              {produtosParaExclusao
                .filter(
                  (p) =>
                    categoriasSelecionadas.length === 0 ||
                    categoriasSelecionadas.includes(p.categoriaId),
                )
                .map((p) => {
                  const marcado = exclusoesSelecionadas.includes(p.id)
                  return (
                    <label key={p.id} className="check-item">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => onToggleExclusao(p.id)}
                      />
                      <span>{p.nome}</span>
                    </label>
                  )
                })}
            </div>
          )}
        </fieldset>

        {erro ? (
          <p className="modal-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <footer className="modal-acoes">
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            disabled={salvando}
          >
            Cancelar
          </button>
          <button type="submit" className="btn btn-pri" disabled={salvando}>
            {salvando
              ? 'Salvando…'
              : modal.modo === 'criar'
                ? 'Criar grupo'
                : 'Salvar grupo'}
          </button>
        </footer>
      </form>
    </div>
  )
}