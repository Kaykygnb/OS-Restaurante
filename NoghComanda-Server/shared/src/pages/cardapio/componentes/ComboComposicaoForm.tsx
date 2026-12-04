import { formatarPreco } from '../preco'
import type { ComboComposicaoItem, Item } from '../tipos'
import './ComboComposicaoForm.css'

export type OpcaoTamanhoCombo = {
  tamanhoId: string
  itemProdutoId: string
  nomeProduto: string
  nomeTamanho: string
  precoCentavos: number
  label: string
}

type Props = {
  composicao: ComboComposicaoItem[]
  /** Opções de tamanhos de ITEMs ativos (não combos). */
  opcoes: OpcaoTamanhoCombo[]
  disabled?: boolean
  onAdicionar: (tamanhoId: string) => void
  onQuantidadeChange: (id: string, quantidade: number) => void
  onRemover: (id: string) => void
  /** Preenche o preço do combo com a soma (só sugestão — usuário pode editar). */
  onUsarSomaComoPreco?: (somaCentavos: number) => void
}

/** Monta lista plana de tamanhos de itens (exclui combos e o próprio produto). */
export function opcoesComboDeItens(
  itens: Item[],
  { excluirProdutoId }: { excluirProdutoId?: string } = {},
): OpcaoTamanhoCombo[] {
  const out: OpcaoTamanhoCombo[] = []
  for (const item of itens) {
    if (item.tipo !== 'item' || item.pausado) continue
    if (excluirProdutoId && item.id === excluirProdutoId) continue
    for (const t of item.tamanhos) {
      if (t.pausado) continue
      out.push({
        tamanhoId: t.id,
        itemProdutoId: item.id,
        nomeProduto: item.nome,
        nomeTamanho: t.nome,
        precoCentavos: t.precoCentavos,
        label: `${item.nome} — ${t.nome} (${formatarPreco(t.precoCentavos)})`,
      })
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
}

export default function ComboComposicaoForm({
  composicao,
  opcoes,
  disabled,
  onAdicionar,
  onQuantidadeChange,
  onRemover,
  onUsarSomaComoPreco,
}: Props) {
  const soma = composicao.reduce(
    (s, c) => s + c.precoCentavos * c.quantidade,
    0,
  )
  const usados = new Set(composicao.map((c) => c.tamanhoId))
  const disponiveis = opcoes.filter((o) => !usados.has(o.tamanhoId))

  return (
    <div className="combo-comp">
      <div className="combo-comp-cab">
        <strong>1. Itens do combo</strong>
        <span>
          Só itens desta mesma categoria. A soma é sugestão — o preço final
          você define no passo 2.
        </span>
      </div>

      <label className="fld">
        <span>Adicionar item</span>
        <select
          value=""
          disabled={disabled || disponiveis.length === 0}
          onChange={(e) => {
            const id = e.target.value
            if (id) onAdicionar(id)
          }}
        >
          <option value="">
            {disponiveis.length
              ? 'Selecione um item desta categoria…'
              : opcoes.length === 0
                ? 'Cadastre itens nesta categoria antes'
                : 'Todos os itens da categoria já foram adicionados'}
          </option>
          {disponiveis.map((o) => (
            <option key={o.tamanhoId} value={o.tamanhoId}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      {composicao.length === 0 ? (
        <p className="combo-comp-vazio">
          Nenhum item ainda. Adicione ao menos 1 produto acima.
        </p>
      ) : (
        <ul className="combo-comp-lista">
          {composicao.map((c) => (
            <li key={c.id} className="combo-comp-linha">
              <div className="combo-comp-info">
                <strong>{c.nomeProduto}</strong>
                <span>
                  {c.nomeTamanho} · {formatarPreco(c.precoCentavos)} cada
                </span>
              </div>
              <label className="combo-comp-qtd">
                <span>Qtd</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={c.quantidade}
                  disabled={disabled}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    onQuantidadeChange(
                      c.id,
                      Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1,
                    )
                  }}
                />
              </label>
              <span className="combo-comp-sub">
                {formatarPreco(c.precoCentavos * c.quantidade)}
              </span>
              <button
                type="button"
                className="btn"
                disabled={disabled}
                onClick={() => onRemover(c.id)}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="combo-comp-soma" role="status">
        <div className="combo-comp-soma-txt">
          <span>Soma dos itens (sugestão)</span>
          <strong>{formatarPreco(soma)}</strong>
        </div>
        {onUsarSomaComoPreco ? (
          <button
            type="button"
            className="btn"
            disabled={disabled || composicao.length === 0 || soma <= 0}
            onClick={() => onUsarSomaComoPreco(soma)}
            title="Copia a soma para o preço do combo — você ainda pode alterar"
          >
            Usar como preço
          </button>
        ) : null}
      </div>
      <p className="combo-comp-hint">
        A soma não grava sozinha. Use o botão ou digite o valor do combo abaixo
        (pode ser menor que a soma para dar desconto).
      </p>
    </div>
  )
}
