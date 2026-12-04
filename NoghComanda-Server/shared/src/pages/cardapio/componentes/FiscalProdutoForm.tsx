import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  buscarNcmPorTexto,
  consultarCest,
  consultarCfop,
  consultarNcm,
  type CestSugestao,
  type DadosCodigoDesc,
} from '../../../api/externos/ncm'
import type { FiscalProdutoForm as FiscalForm } from '../tipos'
import './FiscalProdutoForm.css'

export type PadroesFiscaisLoja = {
  ncmPadrao: string | null
  cfopPadrao: string
  csosnPadrao: string
  origemPadrao: string
  unidadePadrao: string
  pisCofinsCstPadrao: string
}

type Props = {
  valor: FiscalForm
  /** Nome do produto — usado só na busca auxiliar de NCM. */
  nomeProduto?: string
  padroes?: PadroesFiscaisLoja | null
  disabled?: boolean
  aberto: boolean
  onToggle: () => void
  onChange: (campo: keyof FiscalForm, valor: string) => void
}

type TipState = { text: string; left: number; top: number }

function soDigitos(v: string) {
  return v.replace(/\D/g, '')
}

function InfoTip({ texto, label }: { texto: string; label: string }) {
  const [tip, setTip] = useState<TipState | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const tipId = useId()

  function posicionar() {
    const el = btnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const tipW = Math.min(280, window.innerWidth - 24)
    let left = r.left + r.width / 2 - tipW / 2
    left = Math.max(12, Math.min(left, window.innerWidth - tipW - 12))
    let top = r.bottom + 8
    if (top + 120 > window.innerHeight) {
      top = Math.max(12, r.top - 8 - 100)
    }
    setTip({ text: texto, left, top })
  }

  function esconder() {
    setTip(null)
  }

  useEffect(() => {
    if (!tip) return
    const aoScroll = () => esconder()
    window.addEventListener('scroll', aoScroll, true)
    window.addEventListener('resize', aoScroll)
    return () => {
      window.removeEventListener('scroll', aoScroll, true)
      window.removeEventListener('resize', aoScroll)
    }
  }, [tip])

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="fisc-prod-info"
        aria-label={`Sobre: ${label}`}
        aria-describedby={tip ? tipId : undefined}
        onMouseEnter={posicionar}
        onMouseLeave={esconder}
        onFocus={posicionar}
        onBlur={esconder}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (tip) esconder()
          else posicionar()
        }}
      >
        i
      </button>
      {tip
        ? createPortal(
            <div
              id={tipId}
              className="fisc-prod-tip"
              role="tooltip"
              style={{ left: tip.left, top: tip.top }}
            >
              {tip.text}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

function rotulo(texto: string, info: string) {
  return (
    <span className="fisc-prod-lbl">
      <span>{texto}</span>
      <InfoTip texto={info} label={texto} />
    </span>
  )
}

export const fiscalFormVazio = (): FiscalForm => ({
  ncm: '',
  cest: '',
  cfop: '',
  csosn: '',
  origem: '',
  unidade: '',
  pisCofinsCst: '',
})

export function fiscalFormDeItem(item: {
  ncm: string | null
  cest: string | null
  cfop: string | null
  csosn: string | null
  origem: string | null
  unidade: string | null
  pisCofinsCst: string | null
}): FiscalForm {
  return {
    ncm: item.ncm ?? '',
    cest: item.cest ?? '',
    cfop: item.cfop ?? '',
    csosn: item.csosn ?? '',
    origem: item.origem ?? '',
    unidade: item.unidade ?? '',
    pisCofinsCst: item.pisCofinsCst ?? '',
  }
}

export function fiscalBodyDeForm(form: FiscalForm) {
  const limpo = (v: string) => {
    const t = v.trim()
    return t ? t : null
  }
  return {
    ncm: limpo(soDigitos(form.ncm)) || null,
    cest: limpo(soDigitos(form.cest)) || null,
    cfop: limpo(soDigitos(form.cfop)) || null,
    csosn: limpo(soDigitos(form.csosn)) || null,
    origem: limpo(soDigitos(form.origem).slice(0, 1)) || null,
    unidade: limpo(form.unidade.toUpperCase()) || null,
    pisCofinsCst: limpo(soDigitos(form.pisCofinsCst).slice(0, 2)) || null,
  }
}

export default function FiscalProdutoForm({
  valor,
  nomeProduto = '',
  padroes,
  disabled,
  aberto,
  onToggle,
  onChange,
}: Props) {
  const ph = (loja: string | null | undefined, fallback: string) =>
    loja ? `Padrão loja: ${loja}` : fallback

  const [hintNcm, setHintNcm] = useState('')
  const [hintCest, setHintCest] = useState('')
  const [hintCfop, setHintCfop] = useState('')
  const [cestsNcm, setCestsNcm] = useState<CestSugestao[]>([])
  const [sugestoesNcm, setSugestoesNcm] = useState<DadosCodigoDesc[]>([])
  const [buscandoNcm, setBuscandoNcm] = useState(false)
  const [avisoBuscaNcm, setAvisoBuscaNcm] = useState('')

  async function aoNcmBlur() {
    const ncm = soDigitos(valor.ncm)
    if (ncm.length !== 8) {
      setHintNcm('')
      setCestsNcm([])
      return
    }
    try {
      const dados = await consultarNcm(ncm)
      if (!dados) {
        setHintNcm('NCM não encontrado.')
        setCestsNcm([])
        return
      }
      setHintNcm(dados.descricao)
      setCestsNcm(dados.cests)
    } catch {
      setHintNcm('')
      setCestsNcm([])
    }
  }

  async function aoCestBlur() {
    const cest = soDigitos(valor.cest)
    if (cest.length !== 7) {
      setHintCest('')
      return
    }
    try {
      const dados = await consultarCest(cest)
      setHintCest(dados ? dados.descricao : 'CEST não encontrado.')
    } catch {
      setHintCest('')
    }
  }

  async function aoCfopBlur() {
    const cfop = soDigitos(valor.cfop)
    if (cfop.length !== 4) {
      setHintCfop('')
      return
    }
    try {
      const dados = await consultarCfop(cfop)
      setHintCfop(dados ? dados.descricao : 'CFOP não encontrado.')
    } catch {
      setHintCfop('')
    }
  }

  async function sugerirNcmPeloNome() {
    const termo = nomeProduto.trim()
    if (termo.length < 3) {
      setAvisoBuscaNcm('Digite o nome do produto (mín. 3 letras) para buscar NCM.')
      setSugestoesNcm([])
      return
    }
    setBuscandoNcm(true)
    setAvisoBuscaNcm('')
    setSugestoesNcm([])
    try {
      const lista = await buscarNcmPorTexto(termo)
      if (lista.length === 0) {
        setAvisoBuscaNcm('Nenhum NCM de 8 dígitos encontrado para esse nome.')
        return
      }
      setSugestoesNcm(lista)
      setAvisoBuscaNcm('Sugestões — confira com o contador antes de usar.')
    } catch {
      setAvisoBuscaNcm('Não foi possível buscar NCM agora.')
    } finally {
      setBuscandoNcm(false)
    }
  }

  async function aplicarNcm(codigo: string) {
    onChange('ncm', codigo)
    setSugestoesNcm([])
    setAvisoBuscaNcm('')
    try {
      const dados = await consultarNcm(codigo)
      if (!dados) {
        setHintNcm('')
        setCestsNcm([])
        return
      }
      setHintNcm(dados.descricao)
      setCestsNcm(dados.cests)
    } catch {
      setHintNcm('')
      setCestsNcm([])
    }
  }

  return (
    <section className="fisc-prod">
      <button
        type="button"
        className="fisc-prod-toggle"
        onClick={onToggle}
        aria-expanded={aberto}
      >
        <span className="fisc-prod-toggle-txt">
          Dados fiscais (NFC-e)
          <InfoTip
            label="Dados fiscais"
            texto="Campos da NFC-e deste produto/combo. Em branco, herda os padrões de Configurações › Fiscal. NCM/CEST/CFOP têm consulta auxiliar gratuita; CSOSN, origem, unidade e PIS/COFINS seguem o padrão da loja."
          />
        </span>
        <span className="fisc-prod-chev" aria-hidden>
          {aberto ? '▾' : '▸'}
        </span>
      </button>
      {aberto ? (
        <div className="fisc-prod-corpo">
          <p className="fisc-prod-nota">
            Opcional. Em branco, o item herda os padrões da loja. Combo tem
            fiscal próprio (uma linha na nota).
          </p>

          <div className="fisc-prod-aux">
            <button
              type="button"
              className="btn"
              disabled={disabled || buscandoNcm}
              onClick={() => void sugerirNcmPeloNome()}
            >
              {buscandoNcm ? 'Buscando NCM…' : 'Sugerir NCM pelo nome'}
            </button>
            {avisoBuscaNcm ? (
              <small className="fisc-prod-hint">{avisoBuscaNcm}</small>
            ) : null}
            {sugestoesNcm.length > 0 ? (
              <ul className="fisc-prod-sugestoes">
                {sugestoesNcm.map((s) => (
                  <li key={s.codigo}>
                    <button
                      type="button"
                      className="fisc-prod-sugestao"
                      disabled={disabled}
                      onClick={() => void aplicarNcm(s.codigo)}
                    >
                      <strong>{s.codigo}</strong>
                      <span>{s.descricao}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="fisc-prod-grid">
            <label className="fld">
              {rotulo(
                'NCM',
                '8 dígitos. Ao sair do campo, validamos e mostramos a descrição; se houver CEST relacionado, sugerimos abaixo. Em branco usa o padrão da loja.',
              )}
              <input
                value={valor.ncm}
                onChange={(e) => {
                  onChange('ncm', soDigitos(e.target.value).slice(0, 8))
                  if (hintNcm) setHintNcm('')
                  if (cestsNcm.length) setCestsNcm([])
                }}
                onBlur={() => void aoNcmBlur()}
                inputMode="numeric"
                placeholder={ph(padroes?.ncmPadrao, '8 dígitos')}
                disabled={disabled}
              />
              {hintNcm ? (
                <small className="fisc-prod-hint">{hintNcm}</small>
              ) : null}
              {cestsNcm.length > 0 ? (
                <div className="fisc-prod-cests">
                  <span className="fisc-prod-cests-lbl">CEST relacionados</span>
                  <div className="fisc-prod-cests-lista">
                    {cestsNcm.map((c) => (
                      <button
                        key={c.codigo}
                        type="button"
                        className="fisc-prod-chip"
                        disabled={disabled}
                        title={c.descricao}
                        onClick={() => {
                          onChange('cest', c.codigo)
                          setHintCest(c.descricao)
                        }}
                      >
                        {c.codigo}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </label>
            <label className="fld">
              {rotulo(
                'CEST',
                '7 dígitos. Só se houver substituição tributária. Ao sair do campo, mostramos a descrição. Caso contrário, deixe vazio.',
              )}
              <input
                value={valor.cest}
                onChange={(e) => {
                  onChange('cest', soDigitos(e.target.value).slice(0, 7))
                  if (hintCest) setHintCest('')
                }}
                onBlur={() => void aoCestBlur()}
                inputMode="numeric"
                placeholder="7 dígitos · se houver ST"
                disabled={disabled}
              />
              {hintCest ? (
                <small className="fisc-prod-hint">{hintCest}</small>
              ) : null}
            </label>
            <label className="fld">
              {rotulo(
                'CFOP',
                '4 dígitos. Em NFC-e de balcão o mais comum é 5102. Ao sair, mostramos a descrição oficial.',
              )}
              <input
                value={valor.cfop}
                onChange={(e) => {
                  onChange('cfop', soDigitos(e.target.value).slice(0, 4))
                  if (hintCfop) setHintCfop('')
                }}
                onBlur={() => void aoCfopBlur()}
                inputMode="numeric"
                placeholder={ph(padroes?.cfopPadrao, '5102')}
                disabled={disabled}
              />
              {hintCfop ? (
                <small className="fisc-prod-hint">{hintCfop}</small>
              ) : null}
            </label>
            <label className="fld">
              {rotulo(
                'CSOSN',
                'Depende do regime da loja (Simples/MEI). Não há API pública confiável por produto — use o padrão da loja (ex.: 102).',
              )}
              <input
                value={valor.csosn}
                onChange={(e) =>
                  onChange('csosn', soDigitos(e.target.value).slice(0, 4))
                }
                inputMode="numeric"
                placeholder={ph(padroes?.csosnPadrao, '102')}
                disabled={disabled}
              />
            </label>
            <label className="fld">
              {rotulo(
                'Origem',
                '0 a 8. Restaurante quase sempre 0 (nacional). Sem API por produto — herda o padrão da loja.',
              )}
              <input
                value={valor.origem}
                onChange={(e) =>
                  onChange('origem', soDigitos(e.target.value).slice(0, 1))
                }
                inputMode="numeric"
                placeholder={ph(padroes?.origemPadrao, '0')}
                disabled={disabled}
              />
            </label>
            <label className="fld">
              {rotulo(
                'Unidade',
                'UN, KG, L… Restaurante quase sempre UN. Herda o padrão da loja.',
              )}
              <input
                value={valor.unidade}
                onChange={(e) =>
                  onChange('unidade', e.target.value.toUpperCase().slice(0, 6))
                }
                placeholder={ph(padroes?.unidadePadrao, 'UN')}
                disabled={disabled}
              />
            </label>
            <label className="fld">
              {rotulo(
                'CST PIS/COFINS',
                'No Simples/MEI o usual é 49. Sem API gratuita por produto — herda o padrão da loja.',
              )}
              <input
                value={valor.pisCofinsCst}
                onChange={(e) =>
                  onChange('pisCofinsCst', soDigitos(e.target.value).slice(0, 2))
                }
                inputMode="numeric"
                placeholder={ph(padroes?.pisCofinsCstPadrao, '49')}
                disabled={disabled}
              />
            </label>
          </div>
        </div>
      ) : null}
    </section>
  )
}
