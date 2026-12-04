import type { RefObject } from 'react'
import CampoFoto from './CampoFoto'
import TamanhosForm from './TamanhosForm'
import type { ModalExtra as ModalExtraState, TamanhoForm } from '../tipos'

type Props = {
  modal: ModalExtraState
  nome: string
  descricao: string
  min: string
  max: string
  fotoUrl: string | null
  tamanhos: TamanhoForm[]
  erro: string
  salvando: boolean
  confirmarGratis: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onFechar: () => void
  onSubmit: (e: React.FormEvent) => void
  onNomeChange: (valor: string) => void
  onDescricaoChange: (valor: string) => void
  onMinChange: (valor: string) => void
  onMaxChange: (valor: string) => void
  onAbrirGaleria: () => void
  onRemoverFoto: () => void
  onConfirmarGratisDismiss: () => void
  onTamanhoChange: (
    id: string,
    campo: Exclude<keyof TamanhoForm, 'id'>,
    valor: string,
  ) => void
  onAdicionarTamanho: () => void
  onRemoverTamanho: (id: string) => void
}

export default function ModalExtra({
  modal,
  nome,
  descricao,
  min,
  max,
  fotoUrl,
  tamanhos,
  erro,
  salvando,
  confirmarGratis,
  inputRef,
  onFechar,
  onSubmit,
  onNomeChange,
  onDescricaoChange,
  onMinChange,
  onMaxChange,
  onAbrirGaleria,
  onRemoverFoto,
  onConfirmarGratisDismiss,
  onTamanhoChange,
  onAdicionarTamanho,
  onRemoverTamanho,
}: Props) {
  const rotuloFoto =
    modal.tipo === 'complementos' ? 'complemento' : 'adicional'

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
        aria-labelledby="modal-extra-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-extra-titulo">
            {modal.modo === 'criar' ? 'Novo' : 'Editar'}{' '}
            {modal.tipo === 'complementos' ? 'complemento' : 'adicional'}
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

        <CampoFoto
          label={`Foto do ${rotuloFoto}`}
          fotoUrl={fotoUrl}
          disabled={salvando}
          hint="Quadrada 640×640 px (1:1), WebP até 500 KB. Mesma galeria dos produtos."
          onAbrirGaleria={onAbrirGaleria}
          onRemover={fotoUrl ? onRemoverFoto : undefined}
        />

        <label className="fld">
          <span>Nome</span>
          <input
            ref={inputRef}
            value={nome}
            onChange={(e) => onNomeChange(e.target.value)}
            placeholder={
              modal.tipo === 'complementos' ? 'Ex: Ketchup' : 'Ex: Catupiry'
            }
            maxLength={80}
            disabled={salvando}
          />
        </label>

        <label className="fld">
          <span>Descrição</span>
          <textarea
            value={descricao}
            onChange={(e) => onDescricaoChange(e.target.value)}
            placeholder="Observação opcional…"
            rows={3}
            maxLength={240}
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

        <TamanhosForm
          tamanhos={tamanhos}
          disabled={salvando}
          onChange={onTamanhoChange}
          onAdicionar={onAdicionarTamanho}
          onRemover={onRemoverTamanho}
        />

        {confirmarGratis ? (
          <div className="modal-aviso-gratis" role="status">
            <p>
              Há tamanho com preço R$ 0,00. Este item é <strong>grátis</strong>{' '}
              mesmo?
            </p>
            <div className="modal-aviso-gratis-acoes">
              <button
                type="button"
                className="btn"
                onClick={onConfirmarGratisDismiss}
              >
                Revisar preço
              </button>
              <button type="submit" className="btn btn-pri">
                Sim, é grátis
              </button>
            </div>
          </div>
        ) : null}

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
          {!confirmarGratis ? (
            <button type="submit" className="btn btn-pri" disabled={salvando}>
              {salvando
                ? 'Salvando…'
                : modal.modo === 'criar'
                  ? `Criar ${modal.tipo === 'complementos' ? 'complemento' : 'adicional'}`
                  : 'Salvar'}
            </button>
          ) : null}
        </footer>
      </form>
    </div>
  )
}