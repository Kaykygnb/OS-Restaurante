import { useEffect, useMemo, useState } from 'react'
import {
  baixarXmlNfeApi,
  confirmarNfeApi,
  criarItemEstoque,
  listarItensEstoque,
  type ItemEstoqueApi,
  type NfeImportResultApi,
  type NfeLinhaApi,
} from '../../api/estoque'
import {
  formatarCentavos,
  formatarMicroEmReais,
  formatarQuantidadeLegivel,
} from './formatadores'
import './ConferenciaNfe.css'

type Props = {
  resultado: NfeImportResultApi
  onConfirmado: () => void
  onCancelar: () => void
}

type LinhaUi = NfeLinhaApi & {
  itemIdEscolhido: number | null
  fator: string
  buscaLocal: string
}

function scoreLabel(score: number) {
  if (score >= 95) return 'igual'
  if (score >= 75) return 'parecido'
  return 'possível'
}

/**
 * Conferência da NF-e: nomes semelhantes, vincular, criar item, baixar XML.
 */
export default function ConferenciaNfe({
  resultado,
  onConfirmado,
  onCancelar,
}: Props) {
  const [linhas, setLinhas] = useState<LinhaUi[]>(() =>
    resultado.linhas.map((l) => ({
      ...l,
      itemIdEscolhido: l.itemId,
      fator: String((l.fatorConversao || 1000) / 1000),
      buscaLocal: '',
    })),
  )
  const [itens, setItens] = useState<ItemEstoqueApi[]>([])
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)
  const [criandoCProd, setCriandoCProd] = useState<string | null>(null)

  useEffect(() => {
    void listarItensEstoque({ ativo: '1' })
      .then(setItens)
      .catch(() => setItens([]))
  }, [])

  const pendentes = useMemo(
    () => linhas.filter((l) => !l.itemIdEscolhido).length,
    [linhas],
  )

  function setLinha(cProd: string, patch: Partial<LinhaUi>) {
    setLinhas((prev) =>
      prev.map((l) => (l.cProd === cProd ? { ...l, ...patch } : l)),
    )
  }

  async function criarItemDaLinha(l: LinhaUi) {
    setCriandoCProd(l.cProd)
    setErro('')
    try {
      const r = await criarItemEstoque({
        nome: l.xProd,
        tipo: 'REVENDA',
        unidadeBase: 'UN',
        ean: l.cEAN || undefined,
        custoUnitCentavos: l.custoUnitCentavos,
      })
      const item = (r as { item: ItemEstoqueApi }).item
      setItens((prev) => [item, ...prev])
      setLinha(l.cProd, { itemIdEscolhido: item.id, itemNome: item.nome })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao criar item')
    } finally {
      setCriandoCProd(null)
    }
  }

  async function confirmar() {
    const sem = linhas.find((l) => !l.itemIdEscolhido)
    if (sem) {
      setErro(`Ainda falta ligar: ${sem.xProd}`)
      return
    }
    setBusy(true)
    setErro('')
    try {
      await confirmarNfeApi(
        resultado.nota.id,
        linhas.map((l) => ({
          cProd: l.cProd,
          itemId: Number(l.itemIdEscolhido),
          fatorConversao: Math.round(
            (Number(l.fator.replace(',', '.')) || 1) * 1000,
          ),
          ean: l.cEAN,
        })),
      )
      onConfirmado()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao confirmar nota')
    } finally {
      setBusy(false)
    }
  }

  const emit = resultado.parsed?.emitente
  const totalNota = resultado.parsed?.vNFCentavos

  return (
    <div className="conf-nfe">
      <header className="conf-nfe-cab">
        <div>
          <h2>Conferir nota</h2>
          <p>
            {emit?.razaoSocial || 'Fornecedor'}
            {emit?.cnpj ? ` · CNPJ ${emit.cnpj}` : ''}
            {totalNota != null ? ` · total ${formatarCentavos(totalNota)}` : ''}
          </p>
          <p className="conf-nfe-chave">chave {resultado.nota.chave}</p>
        </div>
        <div className="conf-nfe-cab-acoes">
          <button
            type="button"
            className="conf-nfe-btn sec"
            onClick={() =>
              void baixarXmlNfeApi(
                resultado.nota.id,
                `${resultado.nota.chave}.xml`,
              ).catch((e) =>
                setErro(e instanceof Error ? e.message : 'Falha no download'),
              )
            }
          >
            Baixar XML
          </button>
          <button type="button" className="conf-nfe-btn sec" onClick={onCancelar}>
            Voltar
          </button>
        </div>
      </header>

      <p className="conf-nfe-dica">
        Para cada produto da nota: aceite a sugestão (nome parecido), busque no
        estoque ou crie um item novo. Só depois confirme a entrada.
        {pendentes > 0 ? (
          <>
            {' '}
            <strong>{pendentes} sem vínculo</strong>.
          </>
        ) : (
          ' Tudo ligado.'
        )}
      </p>

      <div className="conf-nfe-lista">
        {linhas.map((l) => {
          const q = l.buscaLocal.trim().toLowerCase()
          const buscaItens = q
            ? itens
                .filter((i) => i.nome.toLowerCase().includes(q))
                .slice(0, 8)
            : []
          const badge = l.vinculado
            ? 'salvo'
            : l.sugerido && l.itemIdEscolhido
              ? 'sugerido'
              : l.itemIdEscolhido
                ? 'ok'
                : 'falta'

          return (
            <article key={l.cProd} className={`conf-nfe-card badge-${badge}`}>
              <div className="conf-nfe-prod">
                <strong>{l.xProd}</strong>
                <small>
                  cód. {l.cProd}
                  {l.cEAN ? ` · EAN ${l.cEAN}` : ''} · {l.qCom}{' '}
                  {l.uCom || 'un'} · {formatarCentavos(l.custoTotalCentavos)}
                </small>
              </div>

              <div className="conf-nfe-status">
                {badge === 'salvo' ? 'Já vinculado ao fornecedor' : null}
                {badge === 'sugerido' ? 'Sugestão por nome/EAN' : null}
                {badge === 'ok' ? 'Pronto' : null}
                {badge === 'falta' ? 'Escolha o item de estoque' : null}
              </div>

              {(l.sugestoes || []).length > 0 && !l.vinculado ? (
                <ul className="conf-nfe-sug">
                  {(l.sugestoes || []).map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={
                          l.itemIdEscolhido === s.id ? 'ativa' : undefined
                        }
                        onClick={() =>
                          setLinha(l.cProd, {
                            itemIdEscolhido: s.id,
                            itemNome: s.nome,
                          })
                        }
                      >
                        <span>
                          <strong>{s.nome}</strong>
                          <small>
                            {scoreLabel(s.score)} · saldo{' '}
                            {formatarQuantidadeLegivel(
                              s.saldoAtual,
                              s.unidadeBase as 'G' | 'ML' | 'UN',
                            )}{' '}
                            · {formatarMicroEmReais(s.custoMedioAtual)}
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="conf-nfe-busca-row">
                <input
                  value={l.buscaLocal}
                  onChange={(e) =>
                    setLinha(l.cProd, { buscaLocal: e.target.value })
                  }
                  placeholder="Buscar outro item no estoque…"
                />
                <label>
                  un. na caixa
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={l.fator}
                    onChange={(e) =>
                      setLinha(l.cProd, { fator: e.target.value })
                    }
                    title="Quantas unidades de estoque equivalem a 1 un da nota"
                  />
                </label>
              </div>

              {buscaItens.length > 0 ? (
                <ul className="conf-nfe-sug">
                  {buscaItens.map((i) => (
                    <li key={i.id}>
                      <button
                        type="button"
                        className={
                          l.itemIdEscolhido === i.id ? 'ativa' : undefined
                        }
                        onClick={() =>
                          setLinha(l.cProd, {
                            itemIdEscolhido: i.id,
                            itemNome: i.nome,
                            buscaLocal: '',
                          })
                        }
                      >
                        <span>
                          <strong>{i.nome}</strong>
                          <small>
                            {i.tipo} · saldo{' '}
                            {formatarQuantidadeLegivel(
                              i.saldoAtual,
                              i.unidadeBase,
                              i.conversoes,
                            )}
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="conf-nfe-escolhido">
                {l.itemIdEscolhido ? (
                  <span>
                    Ligado a:{' '}
                    <strong>
                      {itens.find((i) => i.id === l.itemIdEscolhido)?.nome ||
                        l.itemNome ||
                        `#${l.itemIdEscolhido}`}
                    </strong>
                  </span>
                ) : (
                  <span className="falta-txt">Sem item de estoque</span>
                )}
                <button
                  type="button"
                  className="conf-nfe-btn sec"
                  disabled={criandoCProd === l.cProd}
                  onClick={() => void criarItemDaLinha(l)}
                >
                  {criandoCProd === l.cProd
                    ? 'Criando…'
                    : 'Criar item com este nome'}
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {erro ? <p className="conf-nfe-erro">{erro}</p> : null}

      <footer className="conf-nfe-rodape">
        <button
          type="button"
          className="conf-nfe-btn pri"
          disabled={busy || pendentes > 0}
          onClick={() => void confirmar()}
        >
          {busy ? 'Confirmando…' : 'Confirmar entrada no estoque'}
        </button>
      </footer>
    </div>
  )
}
