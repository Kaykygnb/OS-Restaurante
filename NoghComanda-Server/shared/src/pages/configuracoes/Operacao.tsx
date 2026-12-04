import { useEffect, useState } from 'react'
import {
  atualizarOperacao,
  buscarOperacao,
  type OperacaoApi,
  type StatusFluxoApi,
} from '../../api/operacao'
import { mensagemErro } from './labels'
import './Operacao.css'

type CampoCanal =
  | 'aceitaMesa'
  | 'aceitaBalcao'
  | 'aceitaEntrega'
  | 'aceitaRetirada'
  | 'pularPreparoNoDelivery'

type CampoFluxo = 'fluxoMesaBalcao' | 'fluxoEntrega' | 'fluxoRetirada'

const CANAIS: Array<{
  campo: CampoCanal
  titulo: string
  descricao: string
}> = [
  {
    campo: 'aceitaMesa',
    titulo: 'Mesa',
    descricao: 'Atendimento no salão com mesa numerada.',
  },
  {
    campo: 'aceitaBalcao',
    titulo: 'Balcão',
    descricao: 'Pedido no balcão e venda rápida no PDV.',
  },
  {
    campo: 'aceitaEntrega',
    titulo: 'Entrega',
    descricao: 'Delivery — cliente recebe no endereço.',
  },
  {
    campo: 'aceitaRetirada',
    titulo: 'Retirada',
    descricao: 'Cliente retira o pedido na loja.',
  },
]

const LABEL: Record<StatusFluxoApi | 'CANCELADO', string> = {
  RECEBIDO: 'Recebido',
  PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  EM_EXPEDICAO: 'Expedição',
  AGUARDANDO_RETIRADA: 'Aguardando retirada',
  SAIU: 'Saiu',
  ENTREGUE: 'Entregue',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

/** Opcionais na ordem canônica por canal. */
const OPCIONAIS: Record<CampoFluxo, StatusFluxoApi[]> = {
  fluxoMesaBalcao: ['PREPARO', 'PRONTO'],
  fluxoEntrega: ['PREPARO', 'PRONTO', 'EM_EXPEDICAO', 'SAIU', 'ENTREGUE'],
  fluxoRetirada: ['PREPARO', 'PRONTO', 'AGUARDANDO_RETIRADA'],
}

const FLUXO_META: Array<{
  campo: CampoFluxo
  titulo: string
  mostraSe: (op: OperacaoApi) => boolean
}> = [
  {
    campo: 'fluxoMesaBalcao',
    titulo: 'Mesa / balcão (Em preparo → Pronto)',
    mostraSe: (op) => op.aceitaMesa || op.aceitaBalcao,
  },
  {
    campo: 'fluxoEntrega',
    titulo: 'Entrega',
    mostraSe: (op) => op.aceitaEntrega,
  },
  {
    campo: 'fluxoRetirada',
    titulo: 'Retirada',
    mostraSe: (op) => op.aceitaRetirada,
  },
]

function montarFluxo(
  opcionaisCanal: StatusFluxoApi[],
  ativos: Set<StatusFluxoApi>,
): StatusFluxoApi[] {
  const meio = opcionaisCanal.filter((s) => ativos.has(s))
  return ['RECEBIDO', ...meio, 'FINALIZADO']
}

function EditorFluxo({
  titulo,
  campo,
  fluxo,
  salvando,
  onSalvar,
}: {
  titulo: string
  campo: CampoFluxo
  fluxo: StatusFluxoApi[]
  salvando: boolean
  onSalvar: (campo: CampoFluxo, fluxo: StatusFluxoApi[]) => void
}) {
  const opcionais = OPCIONAIS[campo]
  const ativos = new Set<StatusFluxoApi>(
    fluxo.filter((s) => s !== 'RECEBIDO' && s !== 'FINALIZADO'),
  )

  function toggle(status: StatusFluxoApi) {
    const next = new Set<StatusFluxoApi>(ativos)
    if (next.has(status)) next.delete(status)
    else next.add(status)
    onSalvar(campo, montarFluxo(opcionais, next))
  }

  const preview = montarFluxo(opcionais, ativos)

  return (
    <div className="op-editor">
      <div className="op-editor-cab">
        <strong>{titulo}</strong>
        <span>
          {campo === 'fluxoMesaBalcao'
            ? 'Opcionais: só Em preparo e Pronto, nessa ordem.'
            : 'Recebido e Finalizado fixos. Cancelado sempre disponível.'}
        </span>
      </div>

      <div className="op-pipeline">
        <span className="op-pill fixa">{LABEL.RECEBIDO}</span>
        {opcionais.map((s) => (
          <button
            key={s}
            type="button"
            className={`op-pill toggle${ativos.has(s) ? ' on' : ''}`}
            disabled={salvando}
            aria-pressed={ativos.has(s)}
            onClick={() => toggle(s)}
            title={
              ativos.has(s)
                ? `Remover ${LABEL[s]} do fluxo`
                : `Incluir ${LABEL[s]} no fluxo`
            }
          >
            {LABEL[s]}
          </button>
        ))}
        <span className="op-pill fixa">{LABEL.FINALIZADO}</span>
      </div>

      <ol className="op-fluxo-passos">
        {preview.map((s) => (
          <li key={s}>{LABEL[s]}</li>
        ))}
        <li className="op-fluxo-cancel">{LABEL.CANCELADO} (sempre)</li>
      </ol>
    </div>
  )
}

export default function Operacao() {
  const [op, setOp] = useState<OperacaoApi | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    void (async () => {
      setCarregando(true)
      setErro('')
      try {
        setOp(await buscarOperacao())
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível carregar a operação.'))
      } finally {
        setCarregando(false)
      }
    })()
  }, [])

  async function toggleCanal(campo: CampoCanal) {
    if (!op || salvando) return
    setSalvando(campo)
    setErro('')
    setOk('')
    try {
      const atualizado = await atualizarOperacao({ [campo]: !op[campo] })
      setOp(atualizado)
      setOk('Salvo.')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar.'))
    } finally {
      setSalvando(null)
    }
  }

  async function salvarFluxo(campo: CampoFluxo, fluxo: StatusFluxoApi[]) {
    if (!op || salvando) return
    setSalvando(campo)
    setErro('')
    setOk('')
    try {
      const atualizado = await atualizarOperacao({ [campo]: fluxo })
      setOp(atualizado)
      setOk('Fluxo salvo.')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar o fluxo.'))
    } finally {
      setSalvando(null)
    }
  }

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Operação</h2>
          <p>
            Canais da loja e fluxo de status. No salão/balcão as etapas
            opcionais são Em preparo e Pronto (nessa ordem).
          </p>
        </div>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? <p className="cfg-banner ok">{ok}</p> : null}

      {carregando || !op ? (
        <div className="cfg-vazio">
          <h3>Carregando…</h3>
        </div>
      ) : (
        <>
          <h3 className="op-subtitulo">Canais</h3>
          <p className="op-hint">
            Ligue só o que a casa usa. O PDV e o cardápio passam a oferecer
            esses caminhos.
          </p>
          <div className="op-lista">
            {CANAIS.map((c) => (
              <label key={c.campo} className="op-linha">
                <div className="op-texto">
                  <strong>{c.titulo}</strong>
                  <span>{c.descricao}</span>
                </div>
                <input
                  type="checkbox"
                  checked={op[c.campo]}
                  disabled={salvando === c.campo}
                  onChange={() => void toggleCanal(c.campo)}
                />
              </label>
            ))}

            {(op.aceitaEntrega || op.aceitaRetirada) && (
              <label className="op-linha secundaria">
                <div className="op-texto">
                  <strong>Pular preparo no delivery</strong>
                  <span>
                    Entrega/retirada já nascem em Pronto (se o fluxo tiver
                    Pronto) ou no primeiro passo pós-cozinha.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(op.pularPreparoNoDelivery)}
                  disabled={salvando === 'pularPreparoNoDelivery'}
                  onChange={() => void toggleCanal('pularPreparoNoDelivery')}
                />
              </label>
            )}
          </div>

          <details className="op-avancado">
            <summary>Caminho do pedido na cozinha</summary>
            <p className="op-hint">
              Recebido e Finalizado são fixos. No meio, mesa e balcão só têm
              Em preparo e Pronto, nessa ordem. Entrega e retirada podem ganhar
              etapas a mais.
            </p>
            <div className="op-editores">
              {FLUXO_META.filter((f) => f.mostraSe(op)).map((f) => (
                <EditorFluxo
                  key={f.campo}
                  titulo={f.titulo}
                  campo={f.campo}
                  fluxo={op[f.campo] ?? ['RECEBIDO', 'FINALIZADO']}
                  salvando={salvando === f.campo}
                  onSalvar={(campo, fluxo) => void salvarFluxo(campo, fluxo)}
                />
              ))}
              {!op.aceitaMesa &&
              !op.aceitaBalcao &&
              !op.aceitaEntrega &&
              !op.aceitaRetirada ? (
                <p className="op-hint">Ative ao menos um canal para editar fluxos.</p>
              ) : null}
            </div>
          </details>
        </>
      )}
    </section>
  )
}
