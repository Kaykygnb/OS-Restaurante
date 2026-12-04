import { useEffect, useMemo, useState } from 'react'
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
  /** Já tem vínculo — mostra bloco “trocar”. */
  jaLigado?: boolean
  itemLigadoNome?: string
  itemLigadoSaldo?: string
  onConcluido?: () => void
}

/**
 * Pipeline revenda: criar item OU vincular existente → ficha 1:1 por tamanho.
 * Busca sempre aberta; lista com saldo; qtd = baixa por venda.
 */
export default function VincularEstoque({
  tamanhoId,
  nomeProduto,
  jaLigado = false,
  itemLigadoNome,
  itemLigadoSaldo,
  onConcluido,
}: Props) {
  const [itens, setItens] = useState<ItemEstoqueApi[]>([])
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [qtdVenda, setQtdVenda] = useState('1')
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)
  const [aberto, setAberto] = useState(!jaLigado)

  useEffect(() => {
    setAberto(!jaLigado)
    setBusca('')
    setEscolhido(null)
    setMsg('')
    setErro('')
  }, [tamanhoId, jaLigado])

  useEffect(() => {
    void (async () => {
      try {
        const todos = await listarItensEstoque({ ativo: '1' })
        setItens(
          todos.filter((i) => i.tipo === 'REVENDA' || i.tipo === 'INSUMO'),
        )
      } catch {
        setItens([])
      }
    })()
  }, [tamanhoId])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return itens.slice(0, 50)
    return itens
      .filter(
        (i) =>
          i.nome.toLowerCase().includes(q) ||
          (i.ean && i.ean.includes(q)) ||
          (i.categoria && i.categoria.toLowerCase().includes(q)),
      )
      .slice(0, 50)
  }, [itens, busca])

  const qtdNum = Number(qtdVenda.replace(',', '.'))
  const qtdOk = Number.isFinite(qtdNum) && qtdNum > 0

  async function criarNovo() {
    if (!qtdOk) {
      setErro('Informe a quantidade por venda (ex.: 1)')
      return
    }
    setBusy(true)
    setErro('')
    setMsg('')
    try {
      const r = await controlarRevendaApi({
        tamanhoId,
        nome: nomeProduto,
        quantidadeUnidades: qtdNum,
        substituir: jaLigado,
      })
      setMsg(
        (r as { mensagem?: string }).mensagem ||
          'Item de estoque criado e ligado a este tamanho.',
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
    if (!qtdOk) {
      setErro('Informe a quantidade por venda (ex.: 1)')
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
        quantidadeUnidades: qtdNum,
      })
      setMsg(
        (r as { mensagem?: string }).mensagem ||
          'Tamanho ligado ao item de estoque.',
      )
      onConcluido?.()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao vincular')
    } finally {
      setBusy(false)
    }
  }

  if (jaLigado && !aberto) {
    return (
      <div className="vinc-est vinc-est-ok-box">
        <p>
          Estoque ok
          {itemLigadoNome ? (
            <>
              {' '}
              — ligado a <strong>“{itemLigadoNome}”</strong>
            </>
          ) : null}
          {itemLigadoSaldo ? (
            <>
              {' '}
              · saldo <strong>{itemLigadoSaldo}</strong>
            </>
          ) : null}
          .
        </p>
        <button
          type="button"
          className="vinc-est-sec"
          onClick={() => setAberto(true)}
        >
          Trocar / pesquisar outro item
        </button>
      </div>
    )
  }

  return (
    <div className="vinc-est">
      <h4>{jaLigado ? 'Trocar vínculo com estoque' : 'Ligar ao estoque'}</h4>
      <p>
        Pesquise os itens do estoque (saldo na lista) ou crie um novo. A
        quantidade é quanto baixa por venda deste tamanho.
      </p>

      <label className="vinc-est-qtd">
        <span>Quantidade baixada por venda</span>
        <input
          type="number"
          min="0.001"
          step="0.001"
          value={qtdVenda}
          onChange={(e) => setQtdVenda(e.target.value)}
        />
      </label>

      <div className="vinc-est-busca-wrap">
        <label htmlFor={`vinc-busca-${tamanhoId}`}>Pesquisar no estoque</label>
        <input
          id={`vinc-busca-${tamanhoId}`}
          className="vinc-est-busca"
          value={busca}
          autoFocus={!jaLigado}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={`Ex.: ${nomeProduto || 'nome, categoria ou código'}…`}
        />
        <small>
          {filtrados.length} de {itens.length} itens
          {busca.trim() ? ' (filtrados)' : ''}
        </small>
      </div>

      <ul className="vinc-est-lista">
        {itens.length === 0 ? (
          <li className="vazio">
            Nenhum item no estoque ainda — use “Criar item” abaixo.
          </li>
        ) : filtrados.length === 0 ? (
          <li className="vazio">
            Nada com “{busca}”. Limpe a busca ou crie um item novo.
          </li>
        ) : null}
        {filtrados.map((i) => (
          <li key={i.id} className={escolhido === i.id ? 'sel' : ''}>
            <label>
              <input
                type="radio"
                name={`item-estoque-${tamanhoId}`}
                checked={escolhido === i.id}
                onChange={() => setEscolhido(i.id)}
              />
              <span>
                <strong>{i.nome}</strong>
                <small>
                  {i.tipo} · saldo{' '}
                  {formatarQuantidadeLegivel(
                    i.saldoAtual,
                    i.unidadeBase,
                    i.conversoes,
                  )}{' '}
                  · custo {formatarMicroEmReais(i.custoMedioAtual)}
                  {i.categoria ? ` · ${i.categoria}` : ''}
                </small>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="vinc-est-sec"
        disabled={busy || !escolhido || !qtdOk}
        onClick={() => void vincularExistente()}
      >
        Vincular ao item escolhido ({qtdOk ? qtdNum : '—'} un/venda)
      </button>

      <div className="vinc-est-ou">ou</div>

      <button
        type="button"
        className="vinc-est-pri"
        disabled={busy || !qtdOk}
        onClick={() => void criarNovo()}
      >
        Criar item &quot;{nomeProduto}&quot; e ligar ({qtdOk ? qtdNum : '—'} un)
      </button>

      {jaLigado ? (
        <button
          type="button"
          className="vinc-est-sec"
          onClick={() => setAberto(false)}
        >
          Cancelar
        </button>
      ) : null}

      {erro ? <p className="vinc-est-erro">{erro}</p> : null}
      {msg ? <p className="vinc-est-ok">{msg}</p> : null}
    </div>
  )
}
