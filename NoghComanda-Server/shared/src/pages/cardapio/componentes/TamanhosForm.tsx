import type { TamanhoForm } from '../tipos'
import './TamanhosForm.css'

type Props = {
  tamanhos: TamanhoForm[]
  disabled?: boolean
  /** Título do bloco. */
  titulo?: string
  /** Exibe campo de código de barras (produto). */
  mostrarCodigoBarras?: boolean
  onChange: (
    id: string,
    campo: Exclude<keyof TamanhoForm, 'id'>,
    valor: string,
  ) => void
  onAdicionar: () => void
  onRemover: (id: string) => void
}

/** Lista editável de tamanhos/preços (produto ou extra). */
export default function TamanhosForm({
  tamanhos,
  disabled = false,
  titulo = 'Tamanhos, códigos e preços',
  mostrarCodigoBarras = false,
  onChange,
  onAdicionar,
  onRemover,
}: Props) {
  return (
    <div className="tamanhos-bloco">
      <div className="tamanhos-cab">
        <h3>{titulo}</h3>
        <button
          type="button"
          className="btn"
          onClick={onAdicionar}
          disabled={disabled}
        >
          + Adicionar tamanho
        </button>
      </div>
      <ul className="tamanhos-lista">
        {tamanhos.map((tamanho, index) => (
          <li
            key={tamanho.id}
            className={`tamanho-linha${mostrarCodigoBarras ? '' : ' tamanho-linha-extra'}`}
          >
            <label className="fld">
              <span>Nome {tamanhos.length === 1 ? '(opcional)' : ''}</span>
              <input
                value={tamanho.nome}
                onChange={(e) => onChange(tamanho.id, 'nome', e.target.value)}
                placeholder={
                  tamanhos.length === 1
                    ? 'Único'
                    : index === 0
                      ? 'P'
                      : index === 1
                        ? 'M'
                        : 'G'
                }
                disabled={disabled}
              />
            </label>
            <label className="fld">
              <span>Código (opcional)</span>
              <input
                value={tamanho.codigo}
                onChange={(e) =>
                  onChange(tamanho.id, 'codigo', e.target.value.toUpperCase())
                }
                placeholder={
                  mostrarCodigoBarras
                    ? 'Auto'
                    : tamanhos.length === 1
                      ? 'auto'
                      : `A${index + 1}`
                }
                maxLength={32}
                disabled={disabled}
              />
            </label>
            {mostrarCodigoBarras ? (
              <label className="fld">
                <span>Código de barras</span>
                <input
                  value={tamanho.codigoBarras}
                  onChange={(e) =>
                    onChange(
                      tamanho.id,
                      'codigoBarras',
                      e.target.value.replace(/\D/g, ''),
                    )
                  }
                  placeholder="7891000100011"
                  inputMode="numeric"
                  maxLength={48}
                  disabled={disabled}
                />
              </label>
            ) : null}
            <label className="fld">
              <span>Custo médio (opcional)</span>
              <input
                inputMode="decimal"
                value={tamanho.custoTexto}
                onChange={(e) =>
                  onChange(tamanho.id, 'custoTexto', e.target.value)
                }
                placeholder="—"
                disabled={disabled}
              />
            </label>
            <label className="fld">
              <span>Preço</span>
              <input
                inputMode="decimal"
                value={tamanho.precoTexto}
                onChange={(e) =>
                  onChange(tamanho.id, 'precoTexto', e.target.value)
                }
                placeholder="0,00"
                disabled={disabled}
              />
            </label>
            <button
              type="button"
              className="btn-excluir"
              disabled={disabled || tamanhos.length <= 1}
              aria-label="Remover tamanho"
              onClick={() => onRemover(tamanho.id)}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
