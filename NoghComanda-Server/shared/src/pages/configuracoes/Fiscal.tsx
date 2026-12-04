import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { consultarCep } from '../../api/externos/cep'
import { consultarCnpj } from '../../api/externos/cnpj'
import { consultarNcm } from '../../api/externos/ncm'
import {
  atualizarFiscal,
  buscarFiscal,
  type AmbienteFiscal,
  type ConfigFiscalApi,
  type RegimeTributario,
} from '../../api/fiscal'
import { mensagemErro } from './labels'
import './Fiscal.css'

const REGIMES: { valor: RegimeTributario; label: string }[] = [
  { valor: 4, label: 'MEI (CRT 4)' },
  { valor: 1, label: 'Simples Nacional (CRT 1)' },
  { valor: 2, label: 'Simples com excesso de sublimite (CRT 2)' },
  { valor: 3, label: 'Regime normal (CRT 3)' },
]

function soDigitos(v: string) {
  return v.replace(/\D/g, '')
}

function mascaraCnpj(v: string) {
  const d = soDigitos(v).slice(0, 14)
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

function mascaraCep(v: string) {
  const d = soDigitos(v).slice(0, 8)
  return d.replace(/^(\d{5})(\d)/, '$1-$2')
}

type FormState = {
  cnpj: string
  razaoSocial: string
  nomeFantasia: string
  inscricaoEstadual: string
  regimeTributario: RegimeTributario
  cep: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  municipio: string
  municipioIbge: string
  uf: string
  telefone: string
  email: string
  habilitaNfce: boolean
  ambiente: AmbienteFiscal
  cscHomologacao: string
  idTokenHomologacao: string
  cscProducao: string
  idTokenProducao: string
  serieHomologacao: string
  proximoNumeroHomologacao: string
  serieProducao: string
  proximoNumeroProducao: string
  habilitaContingenciaOffline: boolean
  discriminaImpostos: boolean
  pisCofinsCstPadrao: string
  ncmPadrao: string
  cfopPadrao: string
  csosnPadrao: string
  origemPadrao: string
  unidadePadrao: string
  bebidasComSt: boolean
  cnpjIntermediador: string
  idIntermediador: string
  certificadoNomeArquivo: string
  certificadoValidade: string
  certificadoCnpj: string
}

function formDe(api: ConfigFiscalApi): FormState {
  return {
    cnpj: api.cnpj ? mascaraCnpj(api.cnpj) : '',
    razaoSocial: api.razaoSocial ?? '',
    nomeFantasia: api.nomeFantasia ?? '',
    inscricaoEstadual: api.inscricaoEstadual ?? '',
    regimeTributario: api.regimeTributario,
    cep: api.cep ? mascaraCep(api.cep) : '',
    logradouro: api.logradouro ?? '',
    numero: api.numero ?? '',
    complemento: api.complemento ?? '',
    bairro: api.bairro ?? '',
    municipio: api.municipio ?? '',
    municipioIbge: api.municipioIbge ?? '',
    uf: api.uf ?? '',
    telefone: api.telefone ?? '',
    email: api.email ?? '',
    habilitaNfce: api.habilitaNfce,
    ambiente: api.ambiente,
    cscHomologacao: api.temCscHomologacao ? api.cscHomologacao ?? '' : '',
    idTokenHomologacao: api.temIdTokenHomologacao
      ? api.idTokenHomologacao ?? ''
      : '',
    cscProducao: api.temCscProducao ? api.cscProducao ?? '' : '',
    idTokenProducao: api.temIdTokenProducao ? api.idTokenProducao ?? '' : '',
    serieHomologacao: String(api.serieHomologacao ?? 1),
    proximoNumeroHomologacao:
      api.proximoNumeroHomologacao != null
        ? String(api.proximoNumeroHomologacao)
        : '',
    serieProducao: String(api.serieProducao ?? 1),
    proximoNumeroProducao:
      api.proximoNumeroProducao != null ? String(api.proximoNumeroProducao) : '',
    habilitaContingenciaOffline: api.habilitaContingenciaOffline,
    discriminaImpostos: api.discriminaImpostos,
    pisCofinsCstPadrao: api.pisCofinsCstPadrao ?? '49',
    ncmPadrao: api.ncmPadrao ?? '',
    cfopPadrao: api.cfopPadrao ?? '5102',
    csosnPadrao: api.csosnPadrao ?? '102',
    origemPadrao: api.origemPadrao ?? '0',
    unidadePadrao: api.unidadePadrao ?? 'UN',
    bebidasComSt: api.bebidasComSt,
    cnpjIntermediador: api.cnpjIntermediador
      ? mascaraCnpj(api.cnpjIntermediador)
      : '',
    idIntermediador: api.idIntermediador ?? '',
    certificadoNomeArquivo: api.certificado.nomeArquivo ?? '',
    certificadoValidade: api.certificado.validade
      ? api.certificado.validade.slice(0, 10)
      : '',
    certificadoCnpj: api.certificado.cnpj
      ? mascaraCnpj(api.certificado.cnpj)
      : '',
  }
}

/** Espelha a regra do backend: o que falta para emitir no ambiente atual. */
function faltandoLocal(
  form: FormState,
  meta: ConfigFiscalApi['certificado'] | null,
  senhaCert: string,
): string[] {
  const faltando: string[] = []
  if (soDigitos(form.cnpj).length !== 14) faltando.push('CNPJ')
  if (!form.razaoSocial.trim()) faltando.push('razão social')
  if (!soDigitos(form.inscricaoEstadual)) faltando.push('Inscrição Estadual')
  if (soDigitos(form.cep).length !== 8) faltando.push('CEP')
  if (!form.logradouro.trim()) faltando.push('logradouro')
  if (!form.numero.trim()) faltando.push('número')
  if (!form.bairro.trim()) faltando.push('bairro')
  if (!form.municipio.trim()) faltando.push('município')
  if (!form.uf.trim()) faltando.push('UF')
  if (soDigitos(form.municipioIbge).length !== 7) {
    faltando.push('código IBGE do município')
  }
  const temCert =
    Boolean(meta?.temArquivo) ||
    Boolean(form.certificadoNomeArquivo && senhaCert)
  if (!temCert) faltando.push('certificado A1 e senha')
  if (form.ambiente === 'producao') {
    const cscSalvo =
      form.cscProducao.startsWith('••••') ||
      (form.cscProducao.trim().length >= 16 &&
        form.cscProducao.trim().length <= 36)
    const idSalvo =
      form.idTokenProducao.startsWith('••••') ||
      Boolean(form.idTokenProducao.trim())
    if (!cscSalvo) faltando.push('CSC de produção')
    if (!idSalvo) faltando.push('ID do token de produção')
  } else {
    const cscSalvo =
      form.cscHomologacao.startsWith('••••') ||
      (form.cscHomologacao.trim().length >= 16 &&
        form.cscHomologacao.trim().length <= 36)
    const idSalvo =
      form.idTokenHomologacao.startsWith('••••') ||
      Boolean(form.idTokenHomologacao.trim())
    if (!cscSalvo) faltando.push('CSC de homologação')
    if (!idSalvo) faltando.push('ID do token de homologação')
  }
  return faltando
}

export default function Fiscal() {
  const [form, setForm] = useState<FormState | null>(null)
  const [meta, setMeta] = useState<ConfigFiscalApi['certificado'] | null>(null)
  const [faltandoApi, setFaltandoApi] = useState<string[]>([])
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [avancado, setAvancado] = useState(false)
  const [senhaCert, setSenhaCert] = useState('')
  const [buscandoCnpj, setBuscandoCnpj] = useState(false)
  const [avisoCnpj, setAvisoCnpj] = useState('')
  const [hintNcm, setHintNcm] = useState('')

  useEffect(() => {
    void (async () => {
      setCarregando(true)
      setErro('')
      try {
        const api = await buscarFiscal()
        setForm(formDe(api))
        setMeta(api.certificado)
        setFaltandoApi(api.faltandoParaNfce ?? [])
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível carregar os dados fiscais.'))
      } finally {
        setCarregando(false)
      }
    })()
  }, [])

  const faltando = useMemo(() => {
    if (!form) return faltandoApi
    return faltandoLocal(form, meta, senhaCert)
  }, [form, meta, senhaCert, faltandoApi])

  function setCampo<K extends keyof FormState>(campo: K, valor: FormState[K]) {
    setForm((f) => (f ? { ...f, [campo]: valor } : f))
  }

  async function aoCepBlur() {
    if (!form) return
    try {
      const data = await consultarCep(form.cep)
      if (!data) return
      setForm((f) =>
        f
          ? {
              ...f,
              logradouro: data.logradouro || f.logradouro,
              bairro: data.bairro || f.bairro,
              municipio: data.municipio || f.municipio,
              uf: data.uf || f.uf,
              municipioIbge: data.municipioIbge || f.municipioIbge,
            }
          : f,
      )
    } catch {
      /* CEP offline — ignora */
    }
  }

  async function aoCnpjBlur() {
    if (!form) return
    const digitos = soDigitos(form.cnpj)
    if (digitos.length !== 14) {
      setAvisoCnpj('')
      return
    }
    setBuscandoCnpj(true)
    setAvisoCnpj('')
    try {
      const dados = await consultarCnpj(digitos)
      if (!dados) {
        setAvisoCnpj('CNPJ não encontrado nas bases públicas.')
        return
      }

      let ibge = dados.municipioIbge
      let logradouro = dados.logradouro
      let bairro = dados.bairro
      let municipio = dados.municipio
      let uf = dados.uf
      if ((!ibge || ibge.length !== 7) && dados.cep.length === 8) {
        const cep = await consultarCep(dados.cep)
        if (cep) {
          ibge = cep.municipioIbge || ibge
          logradouro = logradouro || cep.logradouro
          bairro = bairro || cep.bairro
          municipio = municipio || cep.municipio
          uf = uf || cep.uf
        }
      }

      setForm((f) => {
        if (!f) return f
        return {
          ...f,
          razaoSocial: dados.razaoSocial || f.razaoSocial,
          nomeFantasia: dados.nomeFantasia || f.nomeFantasia,
          inscricaoEstadual:
            dados.inscricaoEstadual || f.inscricaoEstadual,
          regimeTributario: dados.regimeSugerido ?? f.regimeTributario,
          cep: dados.cep ? mascaraCep(dados.cep) : f.cep,
          logradouro: logradouro || f.logradouro,
          numero: dados.numero || f.numero,
          complemento: dados.complemento || f.complemento,
          bairro: bairro || f.bairro,
          municipio: municipio || f.municipio,
          municipioIbge: ibge || f.municipioIbge,
          uf: uf || f.uf,
          telefone: dados.telefone || f.telefone,
          email: dados.email || f.email,
          certificadoCnpj: f.certificadoCnpj || mascaraCnpj(dados.cnpj),
        }
      })
      setAvisoCnpj(
        dados.inscricaoEstadual
          ? `Preenchido por ${dados.fonte} (inclui IE). Confira antes de salvar.`
          : `Preenchido por ${dados.fonte}. IE e CSC continuam manuais se não vierem.`,
      )
    } catch {
      setAvisoCnpj('Não foi possível consultar o CNPJ agora.')
    } finally {
      setBuscandoCnpj(false)
    }
  }

  async function aoNcmBlur() {
    if (!form) return
    const ncm = soDigitos(form.ncmPadrao)
    if (ncm.length !== 8) {
      setHintNcm('')
      return
    }
    try {
      const dados = await consultarNcm(ncm)
      setHintNcm(dados ? dados.descricao : 'NCM não encontrado.')
    } catch {
      setHintNcm('')
    }
  }

  function onArquivoCert(file: File | null) {
    if (!file) return
    setCampo('certificadoNomeArquivo', file.name)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!form || salvando) return

    setSalvando(true)
    setErro('')
    setOk('')
    try {
      const body = {
        cnpj: soDigitos(form.cnpj) || null,
        razaoSocial: form.razaoSocial.trim() || null,
        nomeFantasia: form.nomeFantasia.trim() || null,
        inscricaoEstadual: soDigitos(form.inscricaoEstadual) || null,
        regimeTributario: form.regimeTributario,
        cep: soDigitos(form.cep) || null,
        logradouro: form.logradouro.trim() || null,
        numero: form.numero.trim() || null,
        complemento: form.complemento.trim() || null,
        bairro: form.bairro.trim() || null,
        municipio: form.municipio.trim() || null,
        municipioIbge: soDigitos(form.municipioIbge) || null,
        uf: form.uf.trim().toUpperCase() || null,
        telefone: form.telefone.trim() || null,
        email: form.email.trim() || null,
        habilitaNfce: form.habilitaNfce,
        ambiente: form.ambiente,
        cscHomologacao: form.cscHomologacao.trim() || null,
        idTokenHomologacao: form.idTokenHomologacao.trim() || null,
        cscProducao: form.cscProducao.trim() || null,
        idTokenProducao: form.idTokenProducao.trim() || null,
        serieHomologacao: Number(form.serieHomologacao) || 1,
        proximoNumeroHomologacao: form.proximoNumeroHomologacao
          ? Number(form.proximoNumeroHomologacao)
          : null,
        serieProducao: Number(form.serieProducao) || 1,
        proximoNumeroProducao: form.proximoNumeroProducao
          ? Number(form.proximoNumeroProducao)
          : null,
        habilitaContingenciaOffline: form.habilitaContingenciaOffline,
        discriminaImpostos: form.discriminaImpostos,
        pisCofinsCstPadrao: form.pisCofinsCstPadrao || '49',
        ncmPadrao: soDigitos(form.ncmPadrao) || null,
        cfopPadrao: soDigitos(form.cfopPadrao) || '5102',
        csosnPadrao: soDigitos(form.csosnPadrao) || '102',
        origemPadrao: soDigitos(form.origemPadrao).slice(0, 1) || '0',
        unidadePadrao: form.unidadePadrao.trim().toUpperCase() || 'UN',
        bebidasComSt: form.bebidasComSt,
        cnpjIntermediador: soDigitos(form.cnpjIntermediador) || null,
        idIntermediador: form.idIntermediador.trim() || null,
        certificadoNomeArquivo: form.certificadoNomeArquivo.trim() || null,
        certificadoValidade: form.certificadoValidade || null,
        certificadoCnpj: soDigitos(form.certificadoCnpj) || null,
        marcarCertificadoEnviado: Boolean(
          form.certificadoNomeArquivo && senhaCert,
        ),
      }
      const api = await atualizarFiscal(body)
      setForm(formDe(api))
      setMeta(api.certificado)
      setFaltandoApi(api.faltandoParaNfce ?? [])
      setSenhaCert('')
      setOk(
        api.prontoParaNfce
          ? 'Salvo. Dados fiscais completos para emitir NFC-e.'
          : 'Salvo. Status: incompleto — preencha os campos obrigatórios quando for emitir.',
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível salvar.'))
    } finally {
      setSalvando(false)
    }
  }

  async function removerCert() {
    if (!form) return
    setSalvando(true)
    try {
      const api = await atualizarFiscal({ removerCertificado: true })
      setForm(formDe(api))
      setMeta(api.certificado)
      setFaltandoApi(api.faltandoParaNfce ?? [])
      setSenhaCert('')
      setOk('Metadados do certificado removidos.')
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível remover o certificado.'))
    } finally {
      setSalvando(false)
    }
  }

  function rotulo(
    texto: string,
    opts?: boolean | { obrigatorio?: boolean; info?: string },
  ) {
    const obrigatorio = typeof opts === 'boolean' ? opts : Boolean(opts?.obrigatorio)
    const info = typeof opts === 'boolean' ? undefined : opts?.info
    return (
      <span className="fiscal-lbl">
        <span className="fiscal-lbl-txt">
          {texto}
          {obrigatorio ? (
            <abbr className="fiscal-obrig" title="Obrigatório para emitir NFC-e">
              {' '}
              *
            </abbr>
          ) : null}
        </span>
        {info ? (
          <button
            type="button"
            className="fiscal-info"
            aria-label={`Sobre: ${texto}`}
            data-tip={info}
          >
            i
          </button>
        ) : null}
      </span>
    )
  }

  if (carregando || !form) {
    return (
      <div className="fiscal-page">
        <p className="fiscal-nota">Carregando dados fiscais…</p>
      </div>
    )
  }

  const exigeHomolog = form.ambiente === 'homologacao'
  const exigeProducao = form.ambiente === 'producao'

  const completo = faltando.length === 0

  return (
    <form className="fiscal-page" onSubmit={(e) => void salvar(e)}>
      <p className="fiscal-nota">
        Preencher é opcional. Campos com{' '}
        <abbr className="fiscal-obrig" title="Obrigatório para emitir NFC-e">
          *
        </abbr>{' '}
        são necessários para emitir NFC-e. O status abaixo mostra se a
        configuração está completa.
      </p>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {ok ? (
        <p className="cfg-banner ok" role="status">
          {ok}
        </p>
      ) : null}

      <div
        className={`fiscal-status ${completo ? 'ok' : 'incompleto'}`}
        role="status"
      >
        <div className="fiscal-status-topo">
          <span className="fiscal-status-badge">
            {completo ? 'Completo' : 'Incompleto'}
          </span>
          <span className="fiscal-status-amb">
            Ambiente:{' '}
            {form.ambiente === 'producao' ? 'produção' : 'homologação'}
          </span>
        </div>
        {completo ? (
          <p className="fiscal-status-txt">
            Dados suficientes para emitir NFC-e neste ambiente.
          </p>
        ) : (
          <>
            <p className="fiscal-status-txt">
              Faltam {faltando.length} item(ns) para ficar completo:
            </p>
            <ul>
              {faltando.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      {meta?.venceEm30Dias ? (
        <p className="fiscal-alerta" role="status">
          Certificado vence em breve
          {meta.validade
            ? ` (${new Date(meta.validade).toLocaleDateString('pt-BR')})`
            : ''}
          . Renove o A1 e atualize aqui.
        </p>
      ) : null}

      <section className="fiscal-secao">
        <h2>Identificação</h2>
        <div className="fiscal-grid">
          <label className="fld">
            {rotulo('CNPJ', {
              obrigatorio: true,
              info: '14 dígitos. Ao sair do campo, buscamos razão social, fantasia, endereço, IBGE, telefone e IE (quando a base pública tiver) em APIs gratuitas.',
            })}
            <input
              value={form.cnpj}
              onChange={(e) => {
                setCampo('cnpj', mascaraCnpj(e.target.value))
                if (avisoCnpj) setAvisoCnpj('')
              }}
              onBlur={() => void aoCnpjBlur()}
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              disabled={buscandoCnpj}
            />
            {buscandoCnpj ? (
              <small className="fiscal-hint">Consultando CNPJ…</small>
            ) : avisoCnpj ? (
              <small className="fiscal-hint">{avisoCnpj}</small>
            ) : null}
          </label>
          <label className="fld">
            {rotulo('Inscrição estadual', {
              obrigatorio: true,
              info: 'Só números (13 dígitos em MG). Sem IE não dá para se credenciar na SEFAZ nem emitir NFC-e. MEI de comércio em MG também tem IE.',
            })}
            <input
              value={form.inscricaoEstadual}
              onChange={(e) =>
                setCampo('inscricaoEstadual', soDigitos(e.target.value).slice(0, 14))
              }
              inputMode="numeric"
              placeholder="13 dígitos em MG"
            />
          </label>
          <label className="fld fiscal-span-2">
            {rotulo('Razão social', {
              obrigatorio: true,
              info: 'Nome jurídico da empresa no cartão CNPJ, até 60 caracteres. Vai na NFC-e como emitente.',
            })}
            <input
              value={form.razaoSocial}
              onChange={(e) => setCampo('razaoSocial', e.target.value.slice(0, 60))}
              maxLength={60}
            />
          </label>
          <label className="fld fiscal-span-2">
            {rotulo('Nome fantasia', {
              info: 'Nome comercial do restaurante, opcional, até 60 caracteres. Pode aparecer na nota se informado.',
            })}
            <input
              value={form.nomeFantasia}
              onChange={(e) => setCampo('nomeFantasia', e.target.value.slice(0, 60))}
              maxLength={60}
            />
          </label>
          <label className="fld fiscal-span-2">
            {rotulo('Regime tributário (CRT)', {
              obrigatorio: true,
              info: 'Código do regime: 1 Simples Nacional, 2 Simples com excesso de sublimite, 3 regime normal, 4 MEI. MEI usa sempre 4, nunca 1.',
            })}
            <select
              value={form.regimeTributario}
              onChange={(e) =>
                setCampo(
                  'regimeTributario',
                  Number(e.target.value) as RegimeTributario,
                )
              }
            >
              {REGIMES.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {form.regimeTributario === 4 ? (
          <p className="fiscal-nota">
            MEI usa sempre CRT 4 (nunca 1). Em MG a NFC-e é obrigatória desde
            01/08/2026.
          </p>
        ) : null}
      </section>

      <section className="fiscal-secao">
        <h2>Endereço</h2>
        <div className="fiscal-grid">
          <label className="fld">
            {rotulo('CEP', {
              obrigatorio: true,
              info: '8 dígitos do endereço fiscal. Ao sair do campo, buscamos logradouro, bairro, cidade, UF e IBGE (ViaCEP, com fallback).',
            })}
            <input
              value={form.cep}
              onChange={(e) => setCampo('cep', mascaraCep(e.target.value))}
              onBlur={() => void aoCepBlur()}
              inputMode="numeric"
              placeholder="00000-000"
            />
          </label>
          <label className="fld">
            {rotulo('UF', {
              obrigatorio: true,
              info: 'Sigla do estado (2 letras). Em MG a NFC-e segue as regras da SEF-MG / SIARE.',
            })}
            <input
              value={form.uf}
              onChange={(e) =>
                setCampo('uf', e.target.value.toUpperCase().slice(0, 2))
              }
              maxLength={2}
            />
          </label>
          <label className="fld fiscal-span-2">
            {rotulo('Logradouro', {
              obrigatorio: true,
              info: 'Rua, avenida etc. do endereço do emitente na NFC-e. Preenchido pelo CEP quando possível.',
            })}
            <input
              value={form.logradouro}
              onChange={(e) => setCampo('logradouro', e.target.value.slice(0, 60))}
            />
          </label>
          <label className="fld">
            {rotulo('Número', {
              obrigatorio: true,
              info: 'Número do imóvel. Se não houver, use S/N.',
            })}
            <input
              value={form.numero}
              onChange={(e) => setCampo('numero', e.target.value.slice(0, 60))}
              placeholder="S/N"
            />
          </label>
          <label className="fld">
            {rotulo('Complemento', {
              info: 'Opcional: sala, loja, andar etc.',
            })}
            <input
              value={form.complemento}
              onChange={(e) => setCampo('complemento', e.target.value.slice(0, 60))}
            />
          </label>
          <label className="fld">
            {rotulo('Bairro', {
              obrigatorio: true,
              info: 'Bairro do endereço fiscal do estabelecimento.',
            })}
            <input
              value={form.bairro}
              onChange={(e) => setCampo('bairro', e.target.value.slice(0, 60))}
            />
          </label>
          <label className="fld">
            {rotulo('Município', {
              obrigatorio: true,
              info: 'Cidade do emitente. Deve bater com o código IBGE.',
            })}
            <input
              value={form.municipio}
              onChange={(e) => setCampo('municipio', e.target.value.slice(0, 60))}
            />
          </label>
          <label className="fld">
            {rotulo('IBGE município', {
              obrigatorio: true,
              info: 'Código IBGE de 7 dígitos do município. Obrigatório na NFC-e; preenchido automaticamente pelo CEP.',
            })}
            <input
              value={form.municipioIbge}
              onChange={(e) =>
                setCampo('municipioIbge', soDigitos(e.target.value).slice(0, 7))
              }
              inputMode="numeric"
              placeholder="Preenchido pelo CEP"
              readOnly
            />
          </label>
          <label className="fld">
            {rotulo('Telefone', {
              info: 'Opcional. Pode ir nos dados do emitente na nota.',
            })}
            <input
              value={form.telefone}
              onChange={(e) => setCampo('telefone', e.target.value)}
            />
          </label>
          <label className="fld fiscal-span-2">
            {rotulo('E-mail', {
              info: 'Opcional. Contato do estabelecimento; não substitui o e-mail da Focus.',
            })}
            <input
              type="email"
              value={form.email}
              onChange={(e) => setCampo('email', e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="fiscal-secao">
        <h2>
          {rotulo('Certificado A1 (e-CNPJ)', {
            obrigatorio: true,
            info: 'Certificado digital e-CNPJ em arquivo .pfx. Sem ele a Focus não assina nem emite a NFC-e. Costuma vencer em 1 ano.',
          })}
        </h2>
        <p className="fiscal-nota">
          Necessário para emitir. Arquivo e senha não ficam gravados — só
          metadados (nome, validade, CNPJ) para aviso de vencimento.
        </p>
        <div className="fiscal-grid">
          <label className="fld fiscal-span-2">
            {rotulo('Arquivo .pfx', {
              obrigatorio: true,
              info: 'Arquivo do certificado A1 (.pfx ou .p12). Na emissão real é enviado à Focus em base64; aqui só registramos o nome.',
            })}
            <input
              type="file"
              accept=".pfx,.p12"
              onChange={(e) => onArquivoCert(e.target.files?.[0] ?? null)}
            />
            {form.certificadoNomeArquivo ? (
              <small className="fiscal-file">
                Selecionado: {form.certificadoNomeArquivo}
                {meta?.temArquivo ? ' · registrado' : ''}
              </small>
            ) : null}
          </label>
          <label className="fld">
            {rotulo('Senha do certificado', {
              obrigatorio: true,
              info: 'Senha do .pfx, obrigatória junto com o arquivo. Não é gravada neste sistema.',
            })}
            <input
              type="password"
              value={senhaCert}
              onChange={(e) => setSenhaCert(e.target.value)}
              autoComplete="new-password"
              placeholder={
                meta?.temArquivo
                  ? 'Já registrado — informe só se trocar'
                  : 'Não é gravada'
              }
            />
          </label>
          <label className="fld">
            {rotulo('Validade', {
              info: 'Data de vencimento do A1. Avisamos cerca de 30 dias antes para renovar.',
            })}
            <input
              type="date"
              value={form.certificadoValidade}
              onChange={(e) => setCampo('certificadoValidade', e.target.value)}
            />
          </label>
          <label className="fld">
            {rotulo('CNPJ do certificado', {
              info: 'CNPJ contido no certificado. Deve ser o mesmo (ou vinculado) ao CNPJ do emitente.',
            })}
            <input
              value={form.certificadoCnpj}
              onChange={(e) =>
                setCampo('certificadoCnpj', mascaraCnpj(e.target.value))
              }
              inputMode="numeric"
            />
          </label>
        </div>
        {meta?.temArquivo ? (
          <button
            type="button"
            className="btn"
            disabled={salvando}
            onClick={() => void removerCert()}
          >
            Remover metadados do certificado
          </button>
        ) : null}
      </section>

      <section className="fiscal-secao">
        <h2>Credenciamento SEF-MG (SIARE)</h2>
        <p className="fiscal-nota">
          O CSC/ID do ambiente escolhido (teste ou produção) é obrigatório para
          emitir. Homologação só se for testar; produção para emitir de verdade.
        </p>
        <div className="fiscal-grid">
          <label className="fld">
            {rotulo('CSC homologação', {
              obrigatorio: exigeHomolog,
              info: 'Código de Segurança do Contribuinte gerado no SIARE para testes. 16 a 36 caracteres. Sem ele o QR Code da nota de homologação não monta.',
            })}
            <input
              value={form.cscHomologacao}
              onChange={(e) => setCampo('cscHomologacao', e.target.value)}
              placeholder="16–36 caracteres · mascarado se já salvo"
            />
          </label>
          <label className="fld">
            {rotulo('ID token homologação', {
              obrigatorio: exigeHomolog,
              info: 'Identificador do token CSC de homologação no SIARE. Usado junto com o CSC nos testes.',
            })}
            <input
              value={form.idTokenHomologacao}
              onChange={(e) => setCampo('idTokenHomologacao', e.target.value)}
            />
          </label>
          <label className="fld">
            {rotulo('CSC produção', {
              obrigatorio: exigeProducao,
              info: 'CSC de produção do SIARE (16–36 caracteres). Obrigatório para emitir nota que vale de verdade e gerar o QR Code.',
            })}
            <input
              value={form.cscProducao}
              onChange={(e) => setCampo('cscProducao', e.target.value)}
              placeholder="Para emissão real"
            />
          </label>
          <label className="fld">
            {rotulo('ID token produção', {
              obrigatorio: exigeProducao,
              info: 'ID do token CSC de produção no SIARE. Vai junto com o CSC na emissão real.',
            })}
            <input
              value={form.idTokenProducao}
              onChange={(e) => setCampo('idTokenProducao', e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="fiscal-secao">
        <h2>NFC-e</h2>
        <div className="fiscal-checks">
          <label className="fiscal-check">
            <input
              type="checkbox"
              checked={form.habilitaNfce}
              onChange={(e) => setCampo('habilitaNfce', e.target.checked)}
            />
            <span className="fiscal-check-txt">
              Habilitar emissão de NFC-e
              <button
                type="button"
                className="fiscal-info"
                aria-label="Sobre: Habilitar NFC-e"
                data-tip="Liga a emissão de Nota Fiscal de Consumidor Eletrônica (modelo 65) pela Focus no PDV. Preencher os dados continua opcional; o status mostra se está completo."
              >
                i
              </button>
            </span>
          </label>
          <label className="fiscal-check">
            <input
              type="checkbox"
              checked={form.discriminaImpostos}
              onChange={(e) => setCampo('discriminaImpostos', e.target.checked)}
            />
            <span className="fiscal-check-txt">
              Discriminar impostos (Lei da Transparência)
              <button
                type="button"
                className="fiscal-info"
                aria-label="Sobre: Discriminar impostos"
                data-tip="Mostra no cupom os tributos aproximados (federal, estadual, municipal), conforme a Lei da Transparência. Só liga ou desliga."
              >
                i
              </button>
            </span>
          </label>
          <label className="fiscal-check">
            <input
              type="checkbox"
              checked={form.habilitaContingenciaOffline}
              onChange={(e) =>
                setCampo('habilitaContingenciaOffline', e.target.checked)
              }
            />
            <span className="fiscal-check-txt">
              Contingência offline
              <button
                type="button"
                className="fiscal-info"
                aria-label="Sobre: Contingência offline"
                data-tip="Permite emitir NFC-e mesmo se a SEFAZ estiver fora do ar, para transmitir depois. Só liga ou desliga."
              >
                i
              </button>
            </span>
          </label>
        </div>
        <div className="fiscal-grid" style={{ marginTop: 12 }}>
          <label className="fld">
            {rotulo('Ambiente', {
              obrigatorio: true,
              info: 'Homologação = testes (notas sem valor fiscal). Produção = emissão real. O CSC/ID usado é o do ambiente escolhido.',
            })}
            <select
              value={form.ambiente}
              onChange={(e) =>
                setCampo('ambiente', e.target.value as AmbienteFiscal)
              }
            >
              <option value="homologacao">Homologação (teste)</option>
              <option value="producao">Produção</option>
            </select>
          </label>
          <label className="fld">
            {rotulo('PIS/COFINS CST padrão', {
              info: 'CST padrão de PIS/COFINS nos itens. Na NFC-e o grupo pode ir vazio; 49 (outras operações) é o usual no Simples e no MEI.',
            })}
            <input
              value={form.pisCofinsCstPadrao}
              onChange={(e) =>
                setCampo(
                  'pisCofinsCstPadrao',
                  soDigitos(e.target.value).slice(0, 2),
                )
              }
              maxLength={2}
              placeholder="49"
            />
            <small className="fiscal-file">
              Na NFC-e o grupo pode ir vazio; 49 é o padrão sugerido.
            </small>
          </label>
        </div>
        {form.ambiente === 'producao' ? (
          <p className="fiscal-alerta">
            Ambiente de produção: notas valem de verdade. Confirme CSC,
            certificado e IE antes de emitir.
          </p>
        ) : (
          <p className="fiscal-nota">
            Homologação: use CSC/ID de teste do SIARE antes de ir para produção.
          </p>
        )}

        <button
          type="button"
          className="btn fiscal-avancado-toggle"
          onClick={() => setAvancado((v) => !v)}
        >
          {avancado ? 'Ocultar avançado' : 'Série e numeração (opcional)'}
        </button>
        {avancado ? (
          <div className="fiscal-grid" style={{ marginTop: 12 }}>
            <label className="fld">
              {rotulo('Série homologação', {
                info: 'Série das NFC-e de teste. Inteiro; o padrão é 1. A Focus pode preencher sozinha.',
              })}
              <input
                value={form.serieHomologacao}
                onChange={(e) => setCampo('serieHomologacao', e.target.value)}
                inputMode="numeric"
              />
            </label>
            <label className="fld">
              {rotulo('Próximo nº homologação', {
                info: 'Próximo número da NFC-e em homologação. Opcional — a Focus costuma calcular sozinha.',
              })}
              <input
                value={form.proximoNumeroHomologacao}
                onChange={(e) =>
                  setCampo('proximoNumeroHomologacao', e.target.value)
                }
                inputMode="numeric"
                placeholder="Focus calcula"
              />
            </label>
            <label className="fld">
              {rotulo('Série produção', {
                info: 'Série das NFC-e de produção. Inteiro; o padrão é 1.',
              })}
              <input
                value={form.serieProducao}
                onChange={(e) => setCampo('serieProducao', e.target.value)}
                inputMode="numeric"
              />
            </label>
            <label className="fld">
              {rotulo('Próximo nº produção', {
                info: 'Próximo número da NFC-e em produção. Opcional — a Focus costuma calcular sozinha.',
              })}
              <input
                value={form.proximoNumeroProducao}
                onChange={(e) => setCampo('proximoNumeroProducao', e.target.value)}
                inputMode="numeric"
                placeholder="Focus calcula"
              />
            </label>
          </div>
        ) : null}
      </section>

      <section className="fiscal-secao">
        <h2>
          {rotulo('Padrões dos produtos', {
            info: 'Valores usados na NFC-e quando o produto/combo não tem override no cardápio. O modal do produto deixa em branco para herdar daqui.',
          })}
        </h2>
        <p className="fiscal-nota">
          Aplicados a itens e combos sem dados fiscais próprios.
        </p>
        <div className="fiscal-grid">
          <label className="fld">
            {rotulo('NCM padrão', {
              info: 'Nomenclatura comum do Mercosul, 8 dígitos. Ex.: 21069090 para preparações alimentícias. Ao sair do campo, mostramos a descrição oficial.',
            })}
            <input
              value={form.ncmPadrao}
              onChange={(e) => {
                setCampo('ncmPadrao', soDigitos(e.target.value).slice(0, 8))
                if (hintNcm) setHintNcm('')
              }}
              onBlur={() => void aoNcmBlur()}
              inputMode="numeric"
              placeholder="21069090"
            />
            {hintNcm ? <small className="fiscal-hint">{hintNcm}</small> : null}
          </label>
          <label className="fld">
            {rotulo('CFOP padrão', {
              info: 'Código fiscal da operação. Em NFC-e de venda presencial o mais comum é 5102.',
            })}
            <input
              value={form.cfopPadrao}
              onChange={(e) =>
                setCampo('cfopPadrao', soDigitos(e.target.value).slice(0, 4))
              }
              inputMode="numeric"
              placeholder="5102"
            />
          </label>
          <label className="fld">
            {rotulo('CSOSN padrão', {
              info: 'Situação tributária no Simples/MEI. 102 é tributada pelo Simples sem permissão de crédito — usual em restaurante.',
            })}
            <input
              value={form.csosnPadrao}
              onChange={(e) =>
                setCampo('csosnPadrao', soDigitos(e.target.value).slice(0, 4))
              }
              inputMode="numeric"
              placeholder="102"
            />
          </label>
          <label className="fld">
            {rotulo('Origem padrão', {
              info: 'Origem da mercadoria (0 a 8). 0 = nacional. Vai no detalhe do ICMS da NFC-e.',
            })}
            <input
              value={form.origemPadrao}
              onChange={(e) =>
                setCampo('origemPadrao', soDigitos(e.target.value).slice(0, 1))
              }
              inputMode="numeric"
              placeholder="0"
            />
          </label>
          <label className="fld">
            {rotulo('Unidade padrão', {
              info: 'Unidade comercial na nota (UN, KG, L…). Restaurante quase sempre UN.',
            })}
            <input
              value={form.unidadePadrao}
              onChange={(e) =>
                setCampo(
                  'unidadePadrao',
                  e.target.value.toUpperCase().slice(0, 6),
                )
              }
              placeholder="UN"
            />
          </label>
        </div>
      </section>

      <section className="fiscal-secao">
        <h2>Definições do contador</h2>
        <div className="fiscal-checks">
          <label className="fiscal-check">
            <input
              type="checkbox"
              checked={form.bebidasComSt}
              onChange={(e) => setCampo('bebidasComSt', e.target.checked)}
            />
            <span className="fiscal-check-txt">
              Bebidas compradas com substituição tributária (ver nota de entrada)
              <button
                type="button"
                className="fiscal-info"
                aria-label="Sobre: Bebidas com ST"
                data-tip="Indica se as bebidas do fornecedor já vêm com substituição tributária na nota de entrada. Ajuda o contador a definir o tratamento na saída."
              >
                i
              </button>
            </span>
          </label>
        </div>
        <div className="fiscal-grid" style={{ marginTop: 12 }}>
          <label className="fld">
            {rotulo('CNPJ intermediador', {
              info: 'Só quando a venda passa por app (ex.: iFood). É o CNPJ do intermediador que deve constar na NFC-e nesses casos.',
            })}
            <input
              value={form.cnpjIntermediador}
              onChange={(e) =>
                setCampo('cnpjIntermediador', mascaraCnpj(e.target.value))
              }
              inputMode="numeric"
              placeholder="Só se venda por app (iFood etc.)"
            />
          </label>
          <label className="fld">
            {rotulo('ID intermediador', {
              info: 'Identificador do intermediador no ambiente dele (quando a plataforma exigir). Usado junto com o CNPJ nas vendas por app.',
            })}
            <input
              value={form.idIntermediador}
              onChange={(e) => setCampo('idIntermediador', e.target.value)}
            />
          </label>
        </div>
      </section>

      <footer className="fiscal-acoes">
        <button type="submit" className="btn btn-pri" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar dados fiscais'}
        </button>
      </footer>
    </form>
  )
}
