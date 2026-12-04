import { useState } from 'react'
import type { GrupoExtras } from '../tipos'
import './ModalExcluirCategoria.css'

type Modo = 'pausar' | 'mover' | 'excluir'

type Props = {
  grupo: GrupoExtras
  /** Outros grupos do mesmo tipo (destino do mover). */
  destinos: GrupoExtras[]
  /** Ex.: "adicional" / "complemento" */
  rotuloItem: string
  /** Ex.: "adicionais" / "complementos" */
  rotuloItens: string
  salvando: boolean
  erro: string
  onFechar: () => void
  onPausar: () => void
  onMoverEExcluir: (destinoId: string) => void
  onExcluirTudo: () => void
}

export default function ModalExcluirGrupo({
  grupo,
  destinos,
  rotuloItem,
  rotuloItens,
  salvando,
  erro,
  onFechar,
  onPausar,
  onMoverEExcluir,
  onExcluirTudo,
}: Props) {
  const qtd = grupo.itens.length
  const podeMover = qtd > 0 && destinos.length > 0
  const [destinoId, setDestinoId] = useState(destinos[0]?.id ?? '')
  const [modo, setModo] = useState<Modo>(
    podeMover ? 'mover' : grupo.pausado ? 'excluir' : 'pausar',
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
        : 'Pausar grupo'
      : modo === 'mover'
        ? salvando
          ? 'Movendo…'
          : `Mover ${rotuloItens} e excluir grupo`
        : passoExcluir
          ? salvando
            ? 'Excluindo…'
            : 'Confirmar exclusão'
          : qtd > 0
            ? `Excluir grupo e ${rotuloItens}`
            : 'Excluir grupo'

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
        aria-labelledby="modal-excluir-grupo-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-excluir-grupo-titulo">Excluir grupo</h2>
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
              <strong>“{grupo.nome}”</strong> tem{' '}
              <strong>
                {qtd} {qtd === 1 ? rotuloItem : rotuloItens}
              </strong>
              . Escolha o que fazer:
            </>
          ) : (
            <>
              O grupo <strong>“{grupo.nome}”</strong> está vazio. Escolha o que
              fazer:
            </>
          )}
        </p>

        <div className="excluir-cat-opcoes" role="radiogroup" aria-label="Ação">
          {!grupo.pausado ? (
            <label
              className={`excluir-cat-opcao${modo === 'pausar' ? ' sel' : ''}`}
            >
              <input
                type="radio"
                name="excluir-grupo-modo"
                checked={modo === 'pausar'}
                disabled={salvando}
                onChange={() => {
                  setModo('pausar')
                  setPassoExcluir(false)
                }}
              />
              <span>
                <strong>Só pausar</strong>
                <small>
                  Mantém o grupo e os {rotuloItens}; some do cardápio ativo.
                </small>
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
              name="excluir-grupo-modo"
              checked={modo === 'mover'}
              disabled={salvando || !podeMover}
              onChange={() => {
                setModo('mover')
                setPassoExcluir(false)
              }}
            />
            <span>
              <strong>Mover {rotuloItens}</strong>
              <small>
                {podeMover
                  ? `Leva os ${rotuloItens} para outro grupo e exclui só este.`
                  : qtd === 0
                    ? `Sem ${rotuloItens} para mover.`
                    : `Crie outro grupo antes para poder mover.`}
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
                {destinos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nome}
                    {g.pausado ? ' (pausado)' : ''}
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
              name="excluir-grupo-modo"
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
                  ? `Exclui o grupo e todos os ${rotuloItens} dele.`
                  : 'Exclui o grupo.'}
              </small>
            </span>
          </label>
        </div>

        {passoExcluir && modo === 'excluir' ? (
          <p className="excluir-cat-alerta" role="alert">
            Confirma excluir o grupo
            {qtd > 0 ? ` e seus ${qtd} ${rotuloItens}` : ''}? Esta ação não dá
            para desfazer pelo cardápio.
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
