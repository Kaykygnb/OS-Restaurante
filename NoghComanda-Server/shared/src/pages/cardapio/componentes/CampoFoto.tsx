import { FOTO_PRODUTO } from '../../../api/cardapio/imagens'
import './CampoFoto.css'

type Props = {
  label: string
  fotoUrl: string | null
  disabled?: boolean
  hint?: string
  onAbrirGaleria: () => void
  onRemover?: () => void
}

/** Preview + ações de foto (produto ou extra). */
export default function CampoFoto({
  label,
  fotoUrl,
  disabled = false,
  hint = `Quadrada ${FOTO_PRODUTO.ladoPx}×${FOTO_PRODUTO.ladoPx} px (1:1), WebP até 500 KB. Escolha na galeria ou adicione nova (original até 10 MB).`,
  onAbrirGaleria,
  onRemover,
}: Props) {
  return (
    <div className="foto-produto-campo">
      <button
        type="button"
        className="foto-produto-preview"
        onClick={onAbrirGaleria}
        disabled={disabled}
        aria-label={fotoUrl ? `Trocar ${label.toLowerCase()}` : `Adicionar ${label.toLowerCase()}`}
      >
        {fotoUrl ? (
          <img src={fotoUrl} alt="" />
        ) : (
          <span className="foto-produto-placeholder" aria-hidden="true">
            +
          </span>
        )}
      </button>
      <div className="foto-produto-acoes">
        <span className="foto-produto-label">{label}</span>
        <span className="foto-produto-hint">{hint}</span>
        <div className="foto-produto-botoes">
          <button
            type="button"
            className="btn"
            onClick={onAbrirGaleria}
            disabled={disabled}
          >
            {fotoUrl ? 'Trocar foto' : 'Adicionar imagem'}
          </button>
          {fotoUrl && onRemover ? (
            <button
              type="button"
              className="btn"
              onClick={onRemover}
              disabled={disabled}
            >
              Remover
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
