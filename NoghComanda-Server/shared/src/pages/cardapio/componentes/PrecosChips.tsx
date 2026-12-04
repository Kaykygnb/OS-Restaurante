import { formatarPreco } from '../preco'
import type { Tamanho } from '../tipos'
import './PrecosChips.css'

export default function PrecosChips({
  tamanhos,
  onTogglePausa,
}: {
  tamanhos: Tamanho[]
  onTogglePausa: (tamanhoId: string) => void
}) {
  return (
    <div className="item-precos" title="Clique no tamanho para pausar/despausar">
      {tamanhos.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`item-preco-chip${tamanhos.length === 1 ? ' unico' : ''}${t.pausado ? ' pausado' : ''}`}
          aria-pressed={t.pausado}
          aria-label={
            t.pausado
              ? `Despausar tamanho ${t.nome}`
              : `Pausar tamanho ${t.nome}`
          }
          title={t.pausado ? 'Despausar tamanho' : 'Pausar tamanho'}
          onClick={() => onTogglePausa(t.id)}
        >
          {tamanhos.length === 1 ? null : <span>{t.nome}</span>}
          <strong>{formatarPreco(t.precoCentavos)}</strong>
          {t.codigo ? <code className="chip-codigo">{t.codigo}</code> : null}
          {t.pausado ? <em>Pausado</em> : null}
        </button>
      ))}
    </div>
  )
}
