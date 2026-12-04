import { useEffect, useMemo, useState } from 'react'
import {
  listarFichasApi,
  listarItensEstoque,
  salvarFichaApi,
  type ItemEstoqueApi,
} from '../../api/estoque'
import {
  formatarCentavos,
  formatarMicroEmReais,
} from './formatadores'
import './FichaTecnicaEditor.css'

type Linha = {
  key: string
  itemEstoqueId: number
  quantidadeUnidades: string
  fatorPerdaPct: string
}

type Props = {
  tamanhoId?: number
  tamanhoExtraId?: number
  preparoItemId?: number
  /** Preço de venda do tamanho/adicional em centavos (para margem). */
  precoVendaCentavos?: number
  onSalva?: () => void
}

let seq = 0
function novaKey() {
  seq += 1
  return `l${seq}`
}

/**
 * Aba "Ficha técnica" — fala a língua do balcão (unidades, R$, margem %).
 */
export default function FichaTecnicaEditor({
  tamanhoId,
  tamanhoExtraId,
  preparoItemId,
  precoVendaCentavos = 0,
  onSalva,
}: Props) {
  const [itens, setItens] = useState<ItemEstoqueApi[]>([])
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [versao, setVersao] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    void (async () => {
      try {
        const [lista, fichas] = await Promise.all([
          listarItensEstoque({ ativo: '1' }),
          listarFichasApi({
            tamanhoId,
            tamanhoExtraId,
            preparoItemId,
            ativas: true,
          }),
        ])
        setItens(lista)
        const ativa = fichas[0]
        if (ativa) {
          setVersao(ativa.versao)
          setLinhas(
            ativa.itens.map((i) => ({
              key: novaKey(),
              itemEstoqueId: i.itemEstoqueId,
              quantidadeUnidades: String((i.quantidade || 0) / 1000),
              fatorPerdaPct: String((i.fatorPerdaPct || 0) / 100),
            })),
          )
        } else {
          setVersao(null)
          setLinhas([])
        }
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Falha ao carregar ficha')
      }
    })()
  }, [tamanhoId, tamanhoExtraId, preparoItemId])

  const custos = useMemo(() => {
    let totalCentavos = 0
    const porLinha = linhas.map((l) => {
      const item = itens.find((i) => i.id === l.itemEstoqueId)
      const qtdMilesimos = Math.round(Number(l.quantidadeUnidades || 0) * 1000)
      const perdaPb = Math.round(Number(l.fatorPerdaPct || 0) * 100)
      const comPerda = Math.trunc((qtdMilesimos * (10_000 + perdaPb)) / 10_000)
      const micro = item?.custoMedioAtual || 0
      const centavos = Math.round((comPerda * micro) / 10_000_000)
      totalCentavos += centavos
      return centavos
    })
    const margem = precoVendaCentavos - totalCentavos
    const margemPct =
      precoVendaCentavos > 0
        ? Math.round((margem / precoVendaCentavos) * 1000) / 10
        : 0
    return { porLinha, totalCentavos, margem, margemPct }
  }, [linhas, itens, precoVendaCentavos])

  function addLinha() {
    setLinhas((prev) => [
      ...prev,
      {
        key: novaKey(),
        itemEstoqueId: itens[0]?.id || 0,
        quantidadeUnidades: '1',
        fatorPerdaPct: '0',
      },
    ])
  }

  async function salvar() {
    setErro('')
    setOk('')
    if (!linhas.length) {
      setErro('Adicione ao menos um ingrediente')
      return
    }
    setSalvando(true)
    try {
      const ficha = await salvarFichaApi({
        tamanhoId,
        tamanhoExtraId,
        preparoItemId,
        itens: linhas.map((l) => ({
          itemEstoqueId: Number(l.itemEstoqueId),
          quantidade: Math.round(Number(l.quantidadeUnidades) * 1000),
          fatorPerdaPct: Math.round(Number(l.fatorPerdaPct) * 100),
        })),
      })
      setVersao(ficha.versao)
      setOk(
        ficha.versao > 1
          ? 'Salvo. Vale para vendas a partir de agora; as anteriores mantêm a receita antiga.'
          : 'Ficha salva',
      )
      onSalva?.()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao salvar')
    } finally {
      setSalvando(false)
    }
  }

  const margemBaixa = custos.margemPct < 50 && precoVendaCentavos > 0

  return (
    <div className="ficha-tec">
      <header className="ficha-tec-topo">
        <div>
          <h3>Ficha técnica</h3>
          <p>
            {versao
              ? `Versão ${versao} ativa`
              : 'Sem ficha — este produto não baixa estoque'}
          </p>
        </div>
        <button type="button" onClick={addLinha}>
          + ingrediente
        </button>
      </header>

      {erro ? <p className="ficha-tec-erro">{erro}</p> : null}
      {ok ? <p className="ficha-tec-ok">{ok}</p> : null}

      <div className="ficha-tec-linhas">
        {linhas.map((l, idx) => (
          <div key={l.key} className="ficha-tec-linha">
            <select
              value={l.itemEstoqueId}
              onChange={(e) => {
                const v = Number(e.target.value)
                setLinhas((prev) =>
                  prev.map((x) =>
                    x.key === l.key ? { ...x, itemEstoqueId: v } : x,
                  ),
                )
              }}
            >
              {itens.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nome}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.001"
              value={l.quantidadeUnidades}
              onChange={(e) =>
                setLinhas((prev) =>
                  prev.map((x) =>
                    x.key === l.key
                      ? { ...x, quantidadeUnidades: e.target.value }
                      : x,
                  ),
                )
              }
              aria-label="Quantidade"
            />
            <input
              type="number"
              step="0.1"
              value={l.fatorPerdaPct}
              onChange={(e) =>
                setLinhas((prev) =>
                  prev.map((x) =>
                    x.key === l.key
                      ? { ...x, fatorPerdaPct: e.target.value }
                      : x,
                  ),
                )
              }
              aria-label="Perda %"
              placeholder="perda %"
            />
            <span className="ficha-tec-custo">
              {formatarCentavos(custos.porLinha[idx] || 0)}
            </span>
            <button
              type="button"
              className="ficha-tec-remover"
              onClick={() =>
                setLinhas((prev) => prev.filter((x) => x.key !== l.key))
              }
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <footer className="ficha-tec-rodape">
        <div>
          <span>Custo total</span>
          <strong>{formatarCentavos(custos.totalCentavos)}</strong>
        </div>
        <div>
          <span>Preço de venda</span>
          <strong>{formatarCentavos(precoVendaCentavos)}</strong>
        </div>
        <div className={margemBaixa ? 'baixa' : ''}>
          <span>Margem</span>
          <strong>
            {formatarCentavos(custos.margem)} ({custos.margemPct}%)
          </strong>
        </div>
        <button type="button" disabled={salvando} onClick={() => void salvar()}>
          {salvando ? 'Salvando…' : 'Salvar ficha'}
        </button>
      </footer>

      {itens[0] ? (
        <p className="ficha-tec-hint">
          Custos usam o médio atual (ex.:{' '}
          {formatarMicroEmReais(itens[0].custoMedioAtual)} / un do 1º item).
        </p>
      ) : null}
    </div>
  )
}
