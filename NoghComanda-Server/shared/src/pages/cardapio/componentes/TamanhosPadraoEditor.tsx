import './TamanhosPadraoEditor.css'

type Props = {
  valores: string[]
  disabled?: boolean
  onChange: (valores: string[]) => void
}

/**
 * Lista editável de nomes de tamanho padrão (auxiliar de cadastro).
 * Não grava preço/código — só nomes usados ao abrir o modal de criar item.
 */
export default function TamanhosPadraoEditor({
  valores,
  disabled,
  onChange,
}: Props) {
  function atualizar(i: number, valor: string) {
    onChange(valores.map((v, idx) => (idx === i ? valor : v)))
  }

  function remover(i: number) {
    onChange(valores.filter((_, idx) => idx !== i))
  }

  function adicionar() {
    onChange([...valores, ''])
  }

  return (
    <fieldset className="tamanhos-padrao-editor">
      <legend>Tamanhos padrão</legend>
      <p className="modal-hint">
        Auxiliar: ao criar um item, esses nomes já vêm preenchidos. Você pode
        alterar na hora.
      </p>
      <div className="tamanhos-padrao-lista">
        {valores.length === 0 ? (
          <p className="modal-hint">Nenhum tamanho padrão. Opcional.</p>
        ) : (
          valores.map((nome, i) => (
            <div key={i} className="tamanhos-padrao-linha">
              <input
                value={nome}
                onChange={(e) => atualizar(i, e.target.value)}
                placeholder="Ex: P, M, G…"
                maxLength={40}
                disabled={disabled}
                aria-label={`Tamanho padrão ${i + 1}`}
              />
              <button
                type="button"
                className="btn"
                onClick={() => remover(i)}
                disabled={disabled}
                aria-label={`Remover tamanho ${i + 1}`}
              >
                Remover
              </button>
            </div>
          ))
        )}
      </div>
      <button
        type="button"
        className="btn"
        onClick={adicionar}
        disabled={disabled}
      >
        Adicionar tamanho
      </button>
    </fieldset>
  )
}

/** Limpa vazios e duplicatas (case-insensitive) antes de enviar à API. */
export function limparTamanhosPadrao(lista: string[]): string[] {
  const vistos = new Set<string>()
  const out: string[] = []
  for (const raw of lista) {
    const n = raw.trim()
    if (!n) continue
    const key = n.toLocaleLowerCase('pt-BR')
    if (vistos.has(key)) continue
    vistos.add(key)
    out.push(n.slice(0, 40))
  }
  return out
}
