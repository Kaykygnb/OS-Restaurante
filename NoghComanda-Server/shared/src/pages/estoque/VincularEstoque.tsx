import { useEffect, useState } from 'react'
import {
  controlarRevendaApi,
  listarItensEstoque,
  type ItemEstoqueApi,
} from '../../api/estoque'
import {
  formatarMicroEmReais,
  formatarQuantidadeLegivel,
} from './formatadores'
import './VincularEstoque.css'

type Props = {
  tamanhoId: number
  nomeProduto: string
  onConcluido?: () => void
}

/**
 * Pipeline revenda: criar item OU vincular existente → ficha 1:1.
 * Evita duas “Coca” órfãs (uma no catálogo, outra no estoque).
 */
export default function VincularEstoque({
  tamanhoId,
  nomeProduto,
  onConcluido,
}: Props) {
  const [sugestoes, setSugestoes] = useState<ItemEstoqueApi[]>([])
  const [busca, setBusca] = useState(nomeProduto)
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void (async () => {
      try {
        // * Busca itens parecidos pelo nome do produto
        const todos = await listarItensEstoque({ busca: busca || nomeProduto })
        const revendas = todos.filter(
          (i) => i.tipo === 'REVENDA' || i.tipo === 'INSUMO',
        )
        setSugestoes(revendas.slice(0, 10))
      } catch {
        setSugestoes([])
      }
    })()
  }, [busca, nomeProduto])

  async function criarNovo() {
    setBusy(true)
    setErro('')
    setMsg('')
    try {
      const r = await controlarRevendaApi({
        tamanhoId,
        nome: nomeProduto,
      })
      setMsg(
        (r as { mensagem?: string }).mensagem ||
          'Item de estoque criado e ligado a este produto.',
      )
      onConcluido?.()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao criar vínculo')
    } finally {
      setBusy(false)
    }
  }

  async function vincularExistente() {
    if (!escolhido) {
      setErro('Escolha um item da lista')
      return
    }
    setBusy(true)
    setErro('')
    setMsg('')
    try {
      const r = await controlarRevendaApi({
        tamanhoId,
        itemEstoqueId: escolhido,
        substituir: true,
      })
      setMsg(
        (r as { mensagem?: string }).mensagem ||
          'Produto ligado ao item de estoque existente.',
      )
      onConcluido?.()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao vincular')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="vinc-est">
      <h4>Ligar ao estoque</h4>
      <p>
        A venda deste produto precisa baixar um item do estoque. Crie um novo ou
        use um que você já cadastrou (ex.: Coca que entrou na nota).
      </p>

      <button
        type="button"
        className="vinc-est-pri"
        disabled={busy}
        onClick={() => void criarNovo()}
      >
        Criar item &quot;{nomeProduto}&quot; e ligar (1 un)
      </button>

      <div className="vinc-est-ou">ou vincular a um item existente</div>

      <input
        className="vinc-est-busca"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar no estoque…"
      />

      <ul className="vinc-est-lista">
        {sugestoes.length === 0 ? (
          <li className="vazio">Nenhum item parecido — pode criar um novo.</li>
        ) : null}
        {sugestoes.map((i) => (
          <li key={i.id}>
            <label>
              <input
                type="radio"
                name="item-estoque"
                checked={escolhido === i.id}
                onChange={() => setEscolhido(i.id)}
              />
              <span>
                <strong>{i.nome}</strong>
                <small>
                  {i.tipo} ·{' '}
                  {formatarQuantidadeLegivel(
                    i.saldoAtual,
                    i.unidadeBase,
                    i.conversoes,
                  )}{' '}
                  · {formatarMicroEmReais(i.custoMedioAtual)}
                </small>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="vinc-est-sec"
        disabled={busy || !escolhido}
        onClick={() => void vincularExistente()}
      >
        Vincular ao item escolhido
      </button>

      {erro ? <p className="vinc-est-erro">{erro}</p> : null}
      {msg ? <p className="vinc-est-ok">{msg}</p> : null}
    </div>
  )
}
