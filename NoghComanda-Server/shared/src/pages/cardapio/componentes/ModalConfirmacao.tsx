import type { ModalConfirmacao as ModalConfirmacaoState } from '../tipos'
import './ModalConfirmacao.css'

type Props = {
  modal: ModalConfirmacaoState
  onCancelar: () => void
}

export default function ModalConfirmacao({ modal, onCancelar }: Props) {
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancelar()
      }}
    >
      <div
        className="modal-painel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-confirm-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-confirm-titulo">{modal.titulo}</h2>
          <button
            type="button"
            className="btn"
            onClick={onCancelar}
            aria-label="Fechar"
          >
            Fechar
          </button>
        </header>
        <p className="modal-confirm-msg">{modal.mensagem}</p>
        <footer className="modal-acoes">
          <button type="button" className="btn" onClick={onCancelar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-pri btn-perigo"
            onClick={modal.onConfirmar}
          >
            {modal.confirmarLabel ?? 'Confirmar'}
          </button>
        </footer>
      </div>
    </div>
  )
}
