import { useEffect, useMemo, useState } from 'react'
import type { FormaPagamentoApi } from '../../api/formas-pagamento'
import type { TotaisVendaApi } from '../../api/vendas'
import { formatarReais, parseReaisParaCentavos } from './labels'

type Props = {
  totais: TotaisVendaApi
  formas: FormaPagamentoApi[]
  enviando: boolean
  onFechar: () => void
  onPagar: (body: {
    formaPagamentoId: number
    valorCentavos: number
    valorRecebidoCentavos?: number
  }) => void
  onFecharVenda: () => void
}

function centavosParaTexto(centavos: number) {
  return (Math.max(0, centavos) / 100).toFixed(2).replace('.', ',')
}

const CEDULAS = [1000, 2000, 5000, 10000, 20000]

export default function PagamentoVenda({
  totais,
  formas,
  enviando,
  onFechar,
  onPagar,
  onFecharVenda,
}: Props) {
  const ativas = useMemo(
    () => [...formas].filter((f) => f.status).sort((a, b) => a.ordem - b.ordem),
    [formas],
  )
  const [formaId, setFormaId] = useState<number | null>(ativas[0]?.id ?? null)
  const [valorTxt, setValorTxt] = useState(() =>
    centavosParaTexto(totais.resto || 0),
  )
  const [recebidoTxt, setRecebidoTxt] = useState('')

  useEffect(() => {
    setValorTxt(centavosParaTexto(totais.resto || 0))
    setRecebidoTxt('')
  }, [totais.resto])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !enviando) onFechar()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [enviando, onFechar])

  const forma = ativas.find((f) => f.id === formaId) ?? null
  const valorCentavos = parseReaisParaCentavos(valorTxt)
  const recebidoCentavos = parseReaisParaCentavos(recebidoTxt)

  const sugestoesCedulas = useMemo(() => {
    if (!forma?.permiteTroco || valorCentavos == null || valorCentavos <= 0) {
      return []
    }
    const base = CEDULAS.filter((c) => c > valorCentavos)
    const proxMultiplo50 = Math.ceil(valorCentavos / 5000) * 5000
    if (proxMultiplo50 > valorCentavos && !base.includes(proxMultiplo50)) {
      base.push(proxMultiplo50)
    }
    return base.sort((a, b) => a - b).slice(0, 3)
  }, [forma?.permiteTroco, valorCentavos])

  const troco =
    forma?.permiteTroco &&
    valorCentavos != null &&
    recebidoCentavos != null &&
    recebidoCentavos > valorCentavos
      ? recebidoCentavos - valorCentavos
      : 0

  function confirmar() {
    if (!forma || valorCentavos == null || valorCentavos <= 0) return
    if (valorCentavos > totais.resto) return
    onPagar({
      formaPagamentoId: forma.id,
      valorCentavos,
      valorRecebidoCentavos: forma.permiteTroco
        ? Math.max(recebidoCentavos ?? valorCentavos, valorCentavos)
        : undefined,
    })
  }

  return (
    <div
      className="vendas-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-pag-titulo"
      onClick={() => {
        if (!enviando) onFechar()
      }}
    >
      <div className="vendas-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vendas-modal-alca" aria-hidden="true" />
        <div className="vendas-modal-cabeca">
          <div>
            <h3 id="modal-pag-titulo">Pagamento</h3>
            <p className="sub">
              Total {formatarReais(totais.total)} · Pago{' '}
              {formatarReais(totais.pago)}
            </p>
          </div>
          <button
            type="button"
            className="vendas-modal-fechar"
            aria-label="Fechar"
            disabled={enviando}
            onClick={onFechar}
          >
            ✕
          </button>
        </div>

        <div className="vendas-pag-resumo" role="status">
          <span>A pagar</span>
          <strong>{formatarReais(totais.resto)}</strong>
        </div>

        <div className="vendas-modal-corpo">
          {totais.resto <= 0 ? (
            <p className="vendas-aviso" style={{ margin: 0 }}>
              Conta quitada. Pode fechar a venda.
            </p>
          ) : (
            <div className="vendas-form">
              <div className="vendas-pag-formas" role="listbox" aria-label="Forma de pagamento">
                {ativas.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="option"
                    aria-selected={formaId === f.id}
                    className={`vendas-pag-forma${formaId === f.id ? ' ativa' : ''}`}
                    onClick={() => setFormaId(f.id)}
                  >
                    {f.nome}
                  </button>
                ))}
              </div>

              <div className="vendas-campo">
                <div className="vendas-campo-label-row">
                  <label htmlFor="pag-valor">Valor (R$)</label>
                  <button
                    type="button"
                    className="vendas-link-btn"
                    onClick={() =>
                      setValorTxt(centavosParaTexto(totais.resto || 0))
                    }
                  >
                    Usar restante
                  </button>
                </div>
                <input
                  id="pag-valor"
                  value={valorTxt}
                  onChange={(e) => setValorTxt(e.target.value)}
                  inputMode="decimal"
                  enterKeyHint="done"
                />
              </div>

              {forma?.permiteTroco ? (
                <div className="vendas-campo">
                  <label htmlFor="pag-recebido">Recebido (R$)</label>
                  <input
                    id="pag-recebido"
                    value={recebidoTxt}
                    onChange={(e) => setRecebidoTxt(e.target.value)}
                    inputMode="decimal"
                    enterKeyHint="done"
                    placeholder={valorTxt}
                  />
                  {valorCentavos != null && valorCentavos > 0 ? (
                    <div className="vendas-troco-atalhos">
                      <button
                        type="button"
                        className="vendas-chip"
                        onClick={() =>
                          setRecebidoTxt(centavosParaTexto(valorCentavos))
                        }
                      >
                        Exato
                      </button>
                      {sugestoesCedulas.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className="vendas-chip"
                          onClick={() => setRecebidoTxt(centavosParaTexto(c))}
                        >
                          {formatarReais(c)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {troco > 0 ? (
                    <div className="vendas-troco-destaque" role="status">
                      Troco: <strong>{formatarReais(troco)}</strong>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="vendas-modal-rodape">
          {totais.resto <= 0 ? (
            <>
              <button type="button" className="vendas-btn" onClick={onFechar}>
                Voltar
              </button>
              <button
                type="button"
                className="vendas-btn primario"
                disabled={enviando}
                onClick={onFecharVenda}
              >
                {enviando ? 'Fechando…' : 'Fechar venda'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="vendas-btn"
                disabled={enviando}
                onClick={onFechar}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="vendas-btn primario"
                disabled={
                  enviando ||
                  !forma ||
                  valorCentavos == null ||
                  valorCentavos <= 0 ||
                  valorCentavos > totais.resto
                }
                onClick={confirmar}
              >
                {enviando ? 'Registrando…' : 'Registrar'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
