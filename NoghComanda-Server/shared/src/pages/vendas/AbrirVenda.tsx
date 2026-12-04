import { useMemo, useState, type FormEvent } from 'react'
import type { MesaApi } from '../../api/mesas'
import type { OperacaoApi } from '../../api/operacao'
import type { AbrirVendaBody, TipoVendaApi } from '../../api/vendas'
import { LABEL_TIPO, parseReaisParaCentavos } from './labels'

type Props = {
  operacao: OperacaoApi
  mesas: MesaApi[]
  enviando: boolean
  onCancelar: () => void
  onConfirmar: (body: AbrirVendaBody) => void
}

function canaisDe(op: OperacaoApi): TipoVendaApi[] {
  const lista: TipoVendaApi[] = []
  if (op.aceitaMesa) lista.push('MESA')
  if (op.aceitaBalcao) {
    lista.push('BALCAO')
    lista.push('VENDA_RAPIDA')
  }
  if (op.aceitaEntrega) lista.push('ENTREGA')
  if (op.aceitaRetirada) lista.push('RETIRADA')
  return lista
}

export default function AbrirVenda({
  operacao,
  mesas,
  enviando,
  onCancelar,
  onConfirmar,
}: Props) {
  const canais = useMemo(() => canaisDe(operacao), [operacao])
  const [tipo, setTipo] = useState<TipoVendaApi>(canais[0] ?? 'BALCAO')
  const [mesaId, setMesaId] = useState<number | null>(null)
  const [clienteNome, setClienteNome] = useState('')
  const [clienteTelefone, setClienteTelefone] = useState('')
  const [clienteEndereco, setClienteEndereco] = useState('')
  const [observacao, setObservacao] = useState('')
  const [taxaEntrega, setTaxaEntrega] = useState('')
  const [aplicarTaxa, setAplicarTaxa] = useState(tipo === 'MESA')
  const [maisOpcoes, setMaisOpcoes] = useState(false)

  const mesasAtivas = useMemo(
    () => mesas.filter((m) => m.status).sort((a, b) => a.numero - b.numero),
    [mesas],
  )

  const mesaSelecionada = useMemo(
    () => mesasAtivas.find((m) => m.id === mesaId) ?? null,
    [mesasAtivas, mesaId],
  )

  function mudarTipo(t: TipoVendaApi) {
    setTipo(t)
    setMesaId(null)
    if (t === 'MESA') setAplicarTaxa(true)
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    const body: AbrirVendaBody = {
      tipo,
      clienteNome: clienteNome.trim() || null,
      clienteTelefone: clienteTelefone.trim() || null,
      clienteEndereco: clienteEndereco.trim() || null,
      observacao: observacao.trim() || null,
      aplicarTaxaServico: aplicarTaxa,
    }
    if (tipo === 'MESA') {
      if (mesaId == null) return
      body.mesaId = mesaId
    }
    if (tipo === 'ENTREGA') {
      const centavos = parseReaisParaCentavos(taxaEntrega)
      body.taxaEntregaCentavos = centavos ?? 0
    }
    onConfirmar(body)
  }

  if (canais.length === 0) {
    return (
      <div className="vendas-abrir">
        <p className="vendas-vazio">
          Nenhum canal habilitado em Operação. Ative mesa, balcão, entrega ou
          retirada nas configurações do servidor.
        </p>
        <button type="button" className="vendas-btn" onClick={onCancelar}>
          Voltar
        </button>
      </div>
    )
  }

  const labelConfirmar = enviando
    ? 'Abrindo…'
    : tipo === 'MESA' && mesaSelecionada
      ? `Abrir Mesa ${mesaSelecionada.numero}`
      : 'Abrir e lançar itens'

  return (
    <div className="vendas-abrir">
      <div className="vendas-abrir-cabeca">
        <div>
          <h2>Nova venda</h2>
          <p className="vendas-abrir-sub">Escolha o canal e confirme para lançar.</p>
        </div>
        <button
          type="button"
          className="vendas-btn fantasma"
          onClick={onCancelar}
          disabled={enviando}
        >
          Voltar
        </button>
      </div>

      <div className="vendas-canais" role="tablist" aria-label="Canal de venda">
        {canais.map((c) => (
          <button
            key={c}
            type="button"
            className={`vendas-canal${tipo === c ? ' ativa' : ''}`}
            aria-pressed={tipo === c}
            onClick={() => mudarTipo(c)}
          >
            <strong>{LABEL_TIPO[c]}</strong>
            <span>
              {c === 'MESA'
                ? 'Comanda na mesa'
                : c === 'ENTREGA'
                  ? 'Delivery'
                  : c === 'RETIRADA'
                    ? 'Para levar'
                    : c === 'VENDA_RAPIDA'
                      ? 'Checkout rápido'
                      : 'Balcão / fila'}
            </span>
          </button>
        ))}
      </div>

      <form className="vendas-form" onSubmit={enviar}>
        {tipo === 'MESA' ? (
          <div className="vendas-campo">
            <label>Mesa</label>
            {mesasAtivas.length === 0 ? (
              <p className="vendas-vazio" style={{ margin: 0, border: 0 }}>
                Nenhuma mesa cadastrada.
              </p>
            ) : (
              <div className="vendas-mesas-grade" role="listbox" aria-label="Mesas">
                {mesasAtivas.map((m) => {
                  const ocupada = m.ocupacao === 'OCUPADA'
                  const ativa = mesaId === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="option"
                      aria-selected={ativa}
                      disabled={ocupada}
                      className={`vendas-mesa-btn${ativa ? ' ativa' : ''}${ocupada ? ' ocupada' : ''}`}
                      onClick={() => setMesaId(m.id)}
                    >
                      <strong>{m.numero}</strong>
                      <span>{ocupada ? 'Ocupada' : 'Livre'}</span>
                      {ocupada && m.vendaCodigo ? (
                        <em>{m.vendaCodigo}</em>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            )}
            <p className="vendas-campo-hint">
              Toque numa mesa livre. Conta ocupada: volte e abra pela lista.
            </p>
          </div>
        ) : null}

        {tipo === 'ENTREGA' || tipo === 'RETIRADA' || tipo === 'BALCAO' ? (
          <>
            <div className="vendas-campo">
              <label htmlFor="venda-cliente">Cliente (opcional)</label>
              <input
                id="venda-cliente"
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
                placeholder="Nome"
                autoComplete="name"
                enterKeyHint="next"
              />
            </div>
            <div className="vendas-campo">
              <label htmlFor="venda-tel">Telefone</label>
              <input
                id="venda-tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={clienteTelefone}
                onChange={(e) => setClienteTelefone(e.target.value)}
                placeholder="(11) 99999-9999"
                enterKeyHint="next"
              />
            </div>
          </>
        ) : null}

        {tipo === 'ENTREGA' ? (
          <>
            <div className="vendas-campo">
              <label htmlFor="venda-end">Endereço</label>
              <textarea
                id="venda-end"
                value={clienteEndereco}
                onChange={(e) => setClienteEndereco(e.target.value)}
                autoComplete="street-address"
                rows={3}
              />
            </div>
            <div className="vendas-campo">
              <label htmlFor="venda-taxa">Taxa de entrega (R$)</label>
              <input
                id="venda-taxa"
                value={taxaEntrega}
                onChange={(e) => setTaxaEntrega(e.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                enterKeyHint="done"
              />
            </div>
          </>
        ) : null}

        {tipo === 'MESA' || tipo === 'BALCAO' || tipo === 'VENDA_RAPIDA' ? (
          <label className="vendas-check">
            <input
              type="checkbox"
              checked={aplicarTaxa}
              onChange={(e) => setAplicarTaxa(e.target.checked)}
            />
            Aplicar taxa de serviço
          </label>
        ) : null}

        <div className="vendas-mais-opcoes">
          <button
            type="button"
            className="vendas-mais-opcoes-toggle"
            aria-expanded={maisOpcoes}
            onClick={() => setMaisOpcoes((v) => !v)}
          >
            {maisOpcoes ? '▾' : '▸'} Nota da conta (opcional)
          </button>
          {maisOpcoes ? (
            <div className="vendas-campo">
              <label htmlFor="venda-obs">Observação da conta</label>
              <textarea
                id="venda-obs"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                rows={3}
                placeholder="Ex.: aniversário, alergia da mesa… Obs. do prato vai no item."
              />
              <p className="vendas-campo-hint">
                Pedido / sem cebola / ponto da carne: escolha no produto, não
                aqui.
              </p>
            </div>
          ) : null}
        </div>

        <div className="vendas-form-acoes">
          <button
            type="button"
            className="vendas-btn"
            onClick={onCancelar}
            disabled={enviando}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="vendas-btn primario"
            disabled={enviando || (tipo === 'MESA' && mesaId == null)}
          >
            {labelConfirmar}
          </button>
        </div>
      </form>
    </div>
  )
}

export { canaisDe }
