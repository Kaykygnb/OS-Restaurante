import { useState } from 'react'
import type { Categoria } from '../tipos'
import './ModalExcluirCategoria.css'

type Modo = 'pausar' | 'mover' | 'excluir'

type Props = {
  categoria: Categoria
  /** Outras categorias visíveis (destino do mover). */
  destinos: Categoria[]
  salvando: boolean
  erro: string
  onFechar: () => void
  onPausar: () => void
  onMoverEExcluir: (destinoId: string) => void
  onExcluirTudo: () => void
}

export default function ModalExcluirCategoria({
  categoria,
  destinos,
  salvando,
  erro,
  onFechar,
  onPausar,
  onMoverEExcluir,
  onExcluirTudo,
}: Props) {
  const qtd = categoria.itens.length
  const podeMover = qtd > 0 && destinos.length > 0
  const [destinoId, setDestinoId] = useState(destinos[0]?.id ?? '')
  const [modo, setModo] = useState<Modo>(
    podeMover ? 'mover' : categoria.pausado ? 'excluir' : 'pausar',
  )
  const [passoExcluir, setPassoExcluir] = useState(false)

  function confirmar() {
    if (modo === 'pausar') {
      onPausar()
      return
    }
    if (modo === 'mover') {
      if (!destinoId) return
      onMoverEExcluir(destinoId)
      return
    }
    if (!passoExcluir) {
      setPassoExcluir(true)
      return
    }
    onExcluirTudo()
  }

  const labelConfirmar =
    modo === 'pausar'
      ? salvando
        ? 'Pausando…'
        : 'Pausar categoria'
      : modo === 'mover'
        ? salvando
          ? 'Movendo…'
          : 'Mover itens e excluir categoria'
        : passoExcluir
          ? salvando
            ? 'Excluindo…'
            : 'Confirmar exclusão'
          : qtd > 0
            ? 'Excluir categoria e itens'
            : 'Excluir categoria'

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !salvando) onFechar()
      }}
    >
      <div
        className="modal-painel modal-excluir-cat"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-excluir-cat-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-excluir-cat-titulo">Excluir categoria</h2>
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            disabled={salvando}
            aria-label="Fechar"
          >
            Fechar
          </button>
        </header>

        <p className="modal-confirm-msg">
          {qtd > 0 ? (
            <>
              <strong>“{categoria.nome}”</strong> tem{' '}
              <strong>
                {qtd} {qtd === 1 ? 'item' : 'itens'}
              </strong>
              . Escolha o que fazer:
            </>
          ) : (
            <>
              A categoria <strong>“{categoria.nome}”</strong> está vazia.
              Escolha o que fazer:
            </>
          )}
        </p>

        <div className="excluir-cat-opcoes" role="radiogroup" aria-label="Ação">
          {!categoria.pausado ? (
            <label
              className={`excluir-cat-opcao${modo === 'pausar' ? ' sel' : ''}`}
            >
              <input
                type="radio"
                name="excluir-cat-modo"
                checked={modo === 'pausar'}
                disabled={salvando}
                onChange={() => {
                  setModo('pausar')
                  setPassoExcluir(false)
                }}
              />
              <span>
                <strong>Só pausar</strong>
                <small>Mantém a categoria e os itens; some do cardápio ativo.</small>
              </span>
            </label>
          ) : null}

          <label
            className={`excluir-cat-opcao${modo === 'mover' ? ' sel' : ''}${
              !podeMover ? ' off' : ''
            }`}
          >
            <input
              type="radio"
              name="excluir-cat-modo"
              checked={modo === 'mover'}
              disabled={salvando || !podeMover}
              onChange={() => {
                setModo('mover')
                setPassoExcluir(false)
              }}
            />
            <span>
              <strong>Mover itens</strong>
              <small>
                {podeMover
                  ? 'Leva os itens para outra categoria e exclui só esta.'
                  : qtd === 0
                    ? 'Sem itens para mover.'
                    : 'Crie outra categoria antes para poder mover.'}
              </small>
            </span>
          </label>

          {modo === 'mover' && podeMover ? (
            <label className="fld excluir-cat-destino">
              <span>Mover para</span>
              <select
                value={destinoId}
                onChange={(e) => setDestinoId(e.target.value)}
                disabled={salvando}
              >
                {destinos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                    {c.pausado ? ' (pausada)' : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label
            className={`excluir-cat-opcao${modo === 'excluir' ? ' sel' : ''}`}
          >
            <input
              type="radio"
              name="excluir-cat-modo"
              checked={modo === 'excluir'}
              disabled={salvando}
              onChange={() => {
                setModo('excluir')
                setPassoExcluir(false)
              }}
            />
            <span>
              <strong>Excluir tudo</strong>
              <small>
                {qtd > 0
                  ? 'Exclui a categoria e todos os itens dela do cardápio.'
                  : 'Exclui a categoria. O nome fica livre.'}
              </small>
            </span>
          </label>
        </div>

        {passoExcluir && modo === 'excluir' ? (
          <p className="excluir-cat-alerta" role="alert">
            Confirma excluir a categoria
            {qtd > 0 ? ` e seus ${qtd} itens` : ''}? Esta ação não dá para
            desfazer pelo cardápio.
          </p>
        ) : null}

        {erro ? (
          <p className="modal-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <footer className="excluir-cat-acoes">
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            disabled={salvando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`btn btn-pri${modo === 'excluir' ? ' btn-perigo' : ''}`}
            onClick={confirmar}
            disabled={
              salvando || (modo === 'mover' && (!podeMover || !destinoId))
            }
          >
            {labelConfirmar}
          </button>
        </footer>
      </div>
    </div>
  )
}
