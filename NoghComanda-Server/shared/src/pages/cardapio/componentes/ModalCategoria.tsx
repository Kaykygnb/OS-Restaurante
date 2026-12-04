import type { RefObject } from 'react'
import TamanhosPadraoEditor from './TamanhosPadraoEditor'

type Props = {
  editandoId: string | null
  nome: string
  tamanhosPadrao: string[]
  erro: string
  salvando: boolean
  submitDesabilitado: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onFechar: () => void
  onSubmit: (e: React.FormEvent) => void
  onNomeChange: (valor: string) => void
  onTamanhosPadraoChange: (valores: string[]) => void
}

export default function ModalCategoria({
  editandoId,
  nome,
  tamanhosPadrao,
  erro,
  salvando,
  submitDesabilitado,
  inputRef,
  onFechar,
  onSubmit,
  onNomeChange,
  onTamanhosPadraoChange,
}: Props) {
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      <form
        className="modal-painel"
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-categoria-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-categoria-titulo">
            {editandoId ? 'Editar categoria' : 'Nova categoria'}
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
            placeholder="Ex: Pastéis, Bebidas, Lanches…"
            maxLength={60}
          />
        </label>

        <TamanhosPadraoEditor
          valores={tamanhosPadrao}
          disabled={salvando}
          onChange={onTamanhosPadraoChange}
        />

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
          <button
            type="submit"
            className="btn btn-pri"
            disabled={salvando || submitDesabilitado}
          >
            {salvando ? 'Salvando…' : editandoId ? 'Salvar' : 'Criar categoria'}
          </button>
        </footer>
      </form>
    </div>
  )
}
