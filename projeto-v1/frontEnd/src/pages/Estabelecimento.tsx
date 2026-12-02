import { useMemo, useRef, useState } from 'react'
import './Estabelecimento.css'

type Aba = 'dados' | 'endereco' | 'fiscal' | 'operacao'
type Ambiente = 'homologacao' | 'producao'
type Crt = '1' | '2' | '3' | '4'
type LarguraImpressora = '58' | '80'

type HorarioDia = {
  id: string
  dia: string
  abertura: string
  fechamento: string
}

type FormEstabelecimento = {
  nomeFantasia: string
  razaoSocial: string
  cnpj: string
  ie: string
  im: string
  cnae: string
  logoUrl: string | null
  telefone: string
  whatsapp: string
  email: string
  instagramOuSite: string
  cep: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  municipio: string
  codigoIbge: string
  uf: string
  emitirNfce: boolean
  crt: Crt | ''
  ambiente: Ambiente
  serieNfce: string
  proximoNumero: string
  serieContingencia: string
  contingenciaOffline: boolean
  certificadoNome: string
  certificadoCnpj: string
  certificadoValidade: string
  certificadoSalvo: boolean
  senhaCertificado: string
  senhaCertificadoSalva: boolean
  idCsc: string
  csc: string
  cscSalvo: boolean
  tokenFocus: string
  tokenFocusSalvo: boolean
  conexaoFocusOk: boolean
  cpfCnpjContador: string
  nomeContador: string
  emailContador: string
  mostrarIbpt: boolean
  tokenIbpt: string
  tokenIbptSalvo: boolean
  observacaoFiscal: string
  taxaServico: string
  taxaEntregaCentavos: string
  limiteDescontoCentavos: string
  mensagemRodape: string
  larguraImpressora: LarguraImpressora
  horarios: HorarioDia[]
}

const DIAS = [
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
] as const

const INICIAL: FormEstabelecimento = {
  nomeFantasia: '',
  razaoSocial: '',
  cnpj: '',
  ie: '',
  im: '',
  cnae: '',
  logoUrl: null,
  telefone: '',
  whatsapp: '',
  email: '',
  instagramOuSite: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  municipio: '',
  codigoIbge: '',
  uf: '',
  emitirNfce: false,
  crt: '',
  ambiente: 'homologacao',
  serieNfce: '1',
  proximoNumero: '1',
  serieContingencia: '900',
  contingenciaOffline: true,
  certificadoNome: '',
  certificadoCnpj: '',
  certificadoValidade: '',
  certificadoSalvo: false,
  senhaCertificado: '',
  senhaCertificadoSalva: false,
  idCsc: '',
  csc: '',
  cscSalvo: false,
  tokenFocus: '',
  tokenFocusSalvo: false,
  conexaoFocusOk: false,
  cpfCnpjContador: '',
  nomeContador: '',
  emailContador: '',
  mostrarIbpt: false,
  tokenIbpt: '',
  tokenIbptSalvo: false,
  observacaoFiscal: '',
  taxaServico: '10',
  taxaEntregaCentavos: '0,00',
  limiteDescontoCentavos: '5,00',
  mensagemRodape: '',
  larguraImpressora: '80',
  horarios: [],
}

function soDigitos(v: string) {
  return v.replace(/\D/g, '')
}

function uid() {
  return crypto.randomUUID()
}

function validarCNPJ(cnpj: string) {
  const d = soDigitos(cnpj)
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false

  const calc = (base: string, pesos: number[]) => {
    const soma = base
      .split('')
      .reduce((acc, n, i) => acc + Number(n) * pesos[i], 0)
    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }

  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const d1 = calc(d.slice(0, 12), p1)
  const d2 = calc(d.slice(0, 12) + String(d1), p2)
  return d.slice(12) === `${d1}${d2}`
}

/** Validação local do dígito verificador da IE de MG. */
function validarIeMg(ie: string) {
  const d = soDigitos(ie)
  if (d.length !== 13) return false
  if (/^(\d)\1+$/.test(d)) return false

  const pesos1 = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2]
  let soma = 0
  for (let i = 0; i < 12; i++) {
    const prod = Number(d[i]) * pesos1[i]
    soma += prod > 9 ? Math.floor(prod / 10) + (prod % 10) : prod
  }
  const digito = (10 - (soma % 10)) % 10
  return Number(d[12]) === digito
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

function mascaraTelefone(v: string) {
  const d = soDigitos(v).slice(0, 11)
  if (d.length <= 10) {
    return d
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2')
  }
  return d
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2')
}

function emailValido(v: string) {
  if (!v.trim()) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
}

function parseMoedaCentavos(texto: string) {
  const limpo = texto.trim().replace(/[^\d,.-]/g, '')
  if (!limpo) return NaN
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.')
  return Math.round(Number(normalizado) * 100)
}

function certificadoVencendoEm30Dias(validadeIso: string) {
  if (!validadeIso) return false
  const fim = new Date(validadeIso)
  if (Number.isNaN(fim.getTime())) return false
  const agora = new Date()
  const diff = fim.getTime() - agora.getTime()
  return diff > 0 && diff <= 30 * 24 * 60 * 60 * 1000
}

function certificadoVencido(validadeIso: string) {
  if (!validadeIso) return false
  const fim = new Date(validadeIso)
  return !Number.isNaN(fim.getTime()) && fim.getTime() < Date.now()
}

export default function Estabelecimento() {
  const [aba, setAba] = useState<Aba>('dados')
  const [form, setForm] = useState<FormEstabelecimento>(INICIAL)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [avisoCnpj, setAvisoCnpj] = useState('')
  const [avisoCep, setAvisoCep] = useState('')
  const [buscandoCnpj, setBuscandoCnpj] = useState(false)
  const [buscandoCep, setBuscandoCep] = useState(false)
  const [pinProximo, setPinProximo] = useState('')
  const [editandoProximo, setEditandoProximo] = useState(false)
  const logoRef = useRef<HTMLInputElement | null>(null)
  const certRef = useRef<HTMLInputElement | null>(null)

  function patch(parcial: Partial<FormEstabelecimento>) {
    setForm((atual) => ({ ...atual, ...parcial }))
    setOk('')
    if (erro) setErro('')
  }

  const faltandoNfce = useMemo(() => {
    const faltas: string[] = []
    if (!form.razaoSocial.trim()) faltas.push('Razão social')
    if (!validarCNPJ(form.cnpj)) faltas.push('CNPJ válido')
    if (!validarIeMg(form.ie)) faltas.push('Inscrição Estadual válida (MG)')
    if (soDigitos(form.cep).length !== 8) faltas.push('CEP')
    if (!form.logradouro.trim()) faltas.push('Logradouro')
    if (!form.numero.trim()) faltas.push('Número')
    if (!form.bairro.trim()) faltas.push('Bairro')
    if (!form.municipio.trim()) faltas.push('Município')
    if (soDigitos(form.codigoIbge).length !== 7) faltas.push('Código IBGE')
    if (form.uf.trim().length !== 2) faltas.push('UF')
    if (!form.crt) faltas.push('Regime tributário (CRT)')
    if (!form.ambiente) faltas.push('Ambiente')
    const serie = Number(form.serieNfce)
    if (!Number.isInteger(serie) || serie < 1 || serie > 999) {
      faltas.push('Série da NFC-e')
    }
    const prox = Number(form.proximoNumero)
    if (!Number.isInteger(prox) || prox < 1) faltas.push('Próximo número')
    if (form.contingenciaOffline) {
      const sc = Number(form.serieContingencia)
      if (
        !Number.isInteger(sc) ||
        sc < 1 ||
        sc > 999 ||
        sc === serie
      ) {
        faltas.push('Série de contingência (diferente da série normal)')
      }
    }
    if (!form.certificadoSalvo) faltas.push('Certificado digital A1')
    if (certificadoVencido(form.certificadoValidade)) {
      faltas.push('Certificado dentro da validade')
    }
    if (
      form.certificadoCnpj &&
      soDigitos(form.certificadoCnpj) !== soDigitos(form.cnpj)
    ) {
      faltas.push('CNPJ do certificado igual ao do estabelecimento')
    }
    if (!form.senhaCertificadoSalva && !form.senhaCertificado.trim()) {
      faltas.push('Senha do certificado')
    }
    if (!form.idCsc.trim()) faltas.push('ID do CSC')
    if (!form.cscSalvo && !form.csc.trim()) faltas.push('CSC')
    if (!form.tokenFocusSalvo && !form.tokenFocus.trim()) {
      faltas.push('Token da API fiscal (Focus)')
    }
    if (!form.conexaoFocusOk) faltas.push('Conexão Focus testada')
    if (form.mostrarIbpt && !form.tokenIbptSalvo && !form.tokenIbpt.trim()) {
      faltas.push('Token do IBPT')
    }
    return faltas
  }, [form])

  const podeEmitirNfce = faltandoNfce.length === 0

  async function consultarCnpj() {
    const cnpj = soDigitos(form.cnpj)
    if (!validarCNPJ(cnpj)) {
      setAvisoCnpj('Informe um CNPJ válido antes de consultar.')
      return
    }
    setBuscandoCnpj(true)
    setAvisoCnpj('')
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error('falha')
      const data = await res.json()
      const situacao = String(data.descricao_situacao_cadastral ?? '')
      if (situacao && situacao.toUpperCase() !== 'ATIVA') {
        setAvisoCnpj(`Situação cadastral: ${situacao}. Revise antes de salvar.`)
      } else {
        setAvisoCnpj('Dados preenchidos pela BrasilAPI. Revise e salve.')
      }
      patch({
        razaoSocial: String(data.razao_social ?? form.razaoSocial).slice(0, 60),
        nomeFantasia:
          String(data.nome_fantasia || form.nomeFantasia || data.razao_social || '')
            .slice(0, 60) || form.nomeFantasia,
        cnae: soDigitos(String(data.cnae_fiscal ?? '')).slice(0, 7) || form.cnae,
        cep: soDigitos(String(data.cep ?? form.cep)).slice(0, 8),
        logradouro: String(data.logradouro ?? form.logradouro).slice(0, 60),
        numero: String(data.numero ?? form.numero).slice(0, 60),
        complemento: String(data.complemento ?? form.complemento).slice(0, 60),
        bairro: String(data.bairro ?? form.bairro).slice(0, 60),
        municipio: String(data.municipio ?? form.municipio).slice(0, 60),
        uf: String(data.uf ?? form.uf).slice(0, 2).toUpperCase(),
      })
    } catch {
      setAvisoCnpj('Consulta indisponível. Preencha os dados manualmente.')
    } finally {
      setBuscandoCnpj(false)
    }
  }

  async function consultarCep(cepRaw?: string) {
    const cep = soDigitos(cepRaw ?? form.cep)
    if (cep.length !== 8) return
    setBuscandoCep(true)
    setAvisoCep('')
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
        signal: AbortSignal.timeout(6000),
      })
      if (!res.ok) throw new Error('falha')
      const data = await res.json()
      if (data.erro) throw new Error('cep')
      patch({
        cep,
        logradouro: String(data.logradouro ?? '').slice(0, 60),
        bairro: String(data.bairro ?? '').slice(0, 60),
        municipio: String(data.localidade ?? '').slice(0, 60),
        uf: String(data.uf ?? '').slice(0, 2).toUpperCase(),
        codigoIbge: soDigitos(String(data.ibge ?? '')).slice(0, 7),
      })
      setAvisoCep('Endereço preenchido pelo ViaCEP. Revise e salve.')
    } catch {
      setAvisoCep('CEP não encontrado. Preencha o endereço manualmente.')
    } finally {
      setBuscandoCep(false)
    }
  }

  function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (!['image/png', 'image/jpeg'].includes(arquivo.type)) {
      setErro('Logo deve ser PNG ou JPG.')
      return
    }
    if (arquivo.size > 500 * 1024) {
      setErro('Logo deve ter no máximo 500 KB.')
      return
    }
    const leitor = new FileReader()
    leitor.onload = () => {
      if (typeof leitor.result === 'string') patch({ logoUrl: leitor.result })
    }
    leitor.readAsDataURL(arquivo)
  }

  function onCertificado(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    const nome = arquivo.name.toLowerCase()
    if (!nome.endsWith('.pfx') && !nome.endsWith('.p12')) {
      setErro('Envie um certificado A1 (.pfx ou .p12).')
      return
    }
    // Mock: em produção lê o PFX com a senha e extrai CNPJ/validade.
    patch({
      certificadoNome: arquivo.name,
      certificadoSalvo: true,
      certificadoCnpj: soDigitos(form.cnpj) || '00000000000000',
      certificadoValidade: new Date(
        Date.now() + 180 * 24 * 60 * 60 * 1000,
      )
        .toISOString()
        .slice(0, 10),
      emitirNfce: false,
      conexaoFocusOk: false,
    })
    setOk('Certificado carregado (simulado). Confira CNPJ e validade.')
  }

  function testarFocus() {
    if (!form.tokenFocusSalvo && !form.tokenFocus.trim()) {
      setErro('Informe o token da Focus antes de testar.')
      setAba('fiscal')
      return
    }
    patch({
      tokenFocusSalvo: true,
      tokenFocus: '',
      conexaoFocusOk: true,
    })
    setOk('Conexão com a Focus testada com sucesso (simulado).')
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (form.nomeFantasia.trim().length < 2) {
      setErro('Informe o nome fantasia para salvar o estabelecimento.')
      setAba('dados')
      return
    }
    if (form.email && !emailValido(form.email)) {
      setErro('E-mail do estabelecimento inválido.')
      setAba('dados')
      return
    }
    if (form.emailContador && !emailValido(form.emailContador)) {
      setErro('E-mail do contador inválido.')
      setAba('fiscal')
      return
    }
    if (form.emitirNfce && !podeEmitirNfce) {
      setErro('Não é possível manter Emitir NFC-e ligado com pendências.')
      setAba('fiscal')
      return
    }

    const taxa = Number(String(form.taxaServico).replace(',', '.'))
    if (!Number.isFinite(taxa) || taxa < 0 || taxa > 20) {
      setErro('Taxa de serviço deve ser entre 0 e 20%.')
      setAba('operacao')
      return
    }
    const taxaEntrega = parseMoedaCentavos(form.taxaEntregaCentavos)
    const limiteDesc = parseMoedaCentavos(form.limiteDescontoCentavos)
    if (!Number.isFinite(taxaEntrega) || taxaEntrega < 0) {
      setErro('Taxa de entrega inválida.')
      setAba('operacao')
      return
    }
    if (!Number.isFinite(limiteDesc) || limiteDesc < 0) {
      setErro('Limite de desconto inválido.')
      setAba('operacao')
      return
    }

    const proximo = { ...form }
    if (form.senhaCertificado.trim()) {
      proximo.senhaCertificadoSalva = true
      proximo.senhaCertificado = ''
    }
    if (form.csc.trim()) {
      proximo.cscSalvo = true
      proximo.csc = ''
    }
    if (form.tokenFocus.trim()) {
      proximo.tokenFocusSalvo = true
      proximo.tokenFocus = ''
    }
    if (form.tokenIbpt.trim()) {
      proximo.tokenIbptSalvo = true
      proximo.tokenIbpt = ''
    }
    if (!podeEmitirNfce) proximo.emitirNfce = false

    setForm(proximo)
    setErro('')
    setOk(
      proximo.emitirNfce
        ? 'Estabelecimento salvo. Emissão de NFC-e ativa.'
        : 'Estabelecimento salvo. Contas fechadas imprimirão comprovante não fiscal até a NFC-e estar pronta.',
    )
  }

  function tentarLigarNfce(ligado: boolean) {
    if (!ligado) {
      patch({ emitirNfce: false })
      return
    }
    if (!podeEmitirNfce) {
      setErro('Complete os itens pendentes antes de emitir NFC-e.')
      setAba('fiscal')
      return
    }
    patch({ emitirNfce: true })
  }

  function adicionarHorario() {
    patch({
      horarios: [
        ...form.horarios,
        { id: uid(), dia: 'Segunda', abertura: '11:00', fechamento: '23:00' },
      ],
    })
  }

  return (
    <div className="estab-page">
      <header className="estab-topo">
        <div>
          <h1>Estabelecimento</h1>
          <p>
            Cadastro do restaurante. Sem dados fiscais o sistema opera normalmente
            e imprime comprovante não fiscal.
          </p>
        </div>
      </header>

      <div className="estab-abas" role="tablist" aria-label="Seções">
        {(
          [
            ['dados', 'Dados'],
            ['endereco', 'Endereço'],
            ['fiscal', 'Fiscal'],
            ['operacao', 'Operação'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            className={`estab-aba${aba === id ? ' ativa' : ''}`}
            onClick={() => setAba(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="estab-form" onSubmit={salvar}>
        {aba === 'dados' ? (
          <>
            <section className="estab-secao">
              <h2>Identificação</h2>
              <p className="estab-hint">
                <span className="tag obr">Sistema</span> Nome fantasia é o único
                obrigatório para salvar. CNPJ/IE/razão social liberam a NFC-e.
              </p>

              <label className="fld">
                <span>
                  Nome fantasia <em className="req">*</em>
                </span>
                <input
                  value={form.nomeFantasia}
                  maxLength={60}
                  onChange={(e) => patch({ nomeFantasia: e.target.value })}
                  placeholder="Nome que aparece no comprovante"
                />
              </label>

              <label className="fld">
                <span>
                  Razão social <em className="nfce">NFC-e</em>
                </span>
                <input
                  value={form.razaoSocial}
                  maxLength={60}
                  onChange={(e) => patch({ razaoSocial: e.target.value })}
                  placeholder="Razão social (XML)"
                />
              </label>

              <div className="estab-grid-2">
                <label className="fld">
                  <span>
                    CNPJ <em className="nfce">NFC-e</em>
                  </span>
                  <div className="fld-row">
                    <input
                      value={mascaraCnpj(form.cnpj)}
                      onChange={(e) =>
                        patch({
                          cnpj: soDigitos(e.target.value).slice(0, 14),
                          emitirNfce: false,
                          conexaoFocusOk: false,
                        })
                      }
                      placeholder="00.000.000/0000-00"
                      inputMode="numeric"
                    />
                    <button
                      type="button"
                      className="btn"
                      disabled={buscandoCnpj}
                      onClick={consultarCnpj}
                    >
                      {buscandoCnpj ? '…' : 'Consultar'}
                    </button>
                  </div>
                </label>
                <label className="fld">
                  <span>
                    Inscrição Estadual <em className="nfce">NFC-e</em>
                  </span>
                  <input
                    value={form.ie}
                    onChange={(e) =>
                      patch({ ie: soDigitos(e.target.value).slice(0, 14) })
                    }
                    placeholder="Somente dígitos (MG)"
                    inputMode="numeric"
                  />
                </label>
              </div>
              {avisoCnpj ? <p className="estab-aviso">{avisoCnpj}</p> : null}
              {form.cnpj && !validarCNPJ(form.cnpj) ? (
                <p className="estab-aviso erro">CNPJ inválido.</p>
              ) : null}
              {form.ie && !validarIeMg(form.ie) ? (
                <p className="estab-aviso erro">
                  IE inválida para MG (dígito verificador).
                </p>
              ) : null}

              <div className="estab-grid-2">
                <label className="fld">
                  <span>Inscrição Municipal</span>
                  <input
                    value={form.im}
                    maxLength={15}
                    onChange={(e) => patch({ im: e.target.value.slice(0, 15) })}
                    placeholder="Opcional"
                  />
                </label>
                <label className="fld">
                  <span>CNAE principal</span>
                  <input
                    value={form.cnae}
                    onChange={(e) =>
                      patch({ cnae: soDigitos(e.target.value).slice(0, 7) })
                    }
                    placeholder="7 dígitos"
                    inputMode="numeric"
                  />
                </label>
              </div>

              <div className="estab-logo">
                <button
                  type="button"
                  className="estab-logo-preview"
                  onClick={() => logoRef.current?.click()}
                >
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="" />
                  ) : (
                    <span>+</span>
                  )}
                </button>
                <div>
                  <strong>Logo</strong>
                  <p>PNG ou JPG, até 500 KB. Opcional.</p>
                  <div className="fld-row">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => logoRef.current?.click()}
                    >
                      {form.logoUrl ? 'Trocar' : 'Escolher'}
                    </button>
                    {form.logoUrl ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          patch({ logoUrl: null })
                          if (logoRef.current) logoRef.current.value = ''
                        }}
                      >
                        Remover
                      </button>
                    ) : null}
                  </div>
                  <input
                    ref={logoRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    className="escondido"
                    onChange={onLogo}
                  />
                </div>
              </div>
            </section>

            <section className="estab-secao">
              <h2>Contato</h2>
              <div className="estab-grid-2">
                <label className="fld">
                  <span>Telefone</span>
                  <input
                    value={mascaraTelefone(form.telefone)}
                    onChange={(e) =>
                      patch({ telefone: soDigitos(e.target.value).slice(0, 11) })
                    }
                    placeholder="(00) 00000-0000"
                    inputMode="tel"
                  />
                </label>
                <label className="fld">
                  <span>WhatsApp</span>
                  <input
                    value={mascaraTelefone(form.whatsapp)}
                    onChange={(e) =>
                      patch({ whatsapp: soDigitos(e.target.value).slice(0, 11) })
                    }
                    placeholder="(00) 00000-0000"
                    inputMode="tel"
                  />
                </label>
              </div>
              <div className="estab-grid-2">
                <label className="fld">
                  <span>E-mail do estabelecimento</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => patch({ email: e.target.value })}
                    placeholder="contato@email.com"
                  />
                </label>
                <label className="fld">
                  <span>Instagram ou site</span>
                  <input
                    value={form.instagramOuSite}
                    maxLength={100}
                    onChange={(e) =>
                      patch({ instagramOuSite: e.target.value.slice(0, 100) })
                    }
                    placeholder="@restaurante ou https://"
                  />
                </label>
              </div>
            </section>
          </>
        ) : null}

        {aba === 'endereco' ? (
          <section className="estab-secao">
            <h2>Endereço</h2>
            <p className="estab-hint">
              Obrigatório apenas para emitir NFC-e. País fixo 1058 (Brasil) no
              XML — não aparece aqui.
            </p>
            <label className="fld">
              <span>
                CEP <em className="nfce">NFC-e</em>
              </span>
              <div className="fld-row">
                <input
                  value={mascaraCep(form.cep)}
                  onChange={(e) => {
                    const cep = soDigitos(e.target.value).slice(0, 8)
                    patch({ cep })
                    if (cep.length === 8) void consultarCep(cep)
                  }}
                  placeholder="00000-000"
                  inputMode="numeric"
                />
                <button
                  type="button"
                  className="btn"
                  disabled={buscandoCep}
                  onClick={() => void consultarCep()}
                >
                  {buscandoCep ? '…' : 'Buscar'}
                </button>
              </div>
            </label>
            {avisoCep ? <p className="estab-aviso">{avisoCep}</p> : null}

            <label className="fld">
              <span>Logradouro</span>
              <input
                value={form.logradouro}
                maxLength={60}
                onChange={(e) => patch({ logradouro: e.target.value })}
              />
            </label>
            <div className="estab-grid-2">
              <label className="fld">
                <span>Número</span>
                <input
                  value={form.numero}
                  maxLength={60}
                  onChange={(e) => patch({ numero: e.target.value })}
                  placeholder='Ex: 100 ou S/N'
                />
              </label>
              <label className="fld">
                <span>Complemento</span>
                <input
                  value={form.complemento}
                  maxLength={60}
                  onChange={(e) => patch({ complemento: e.target.value })}
                />
              </label>
            </div>
            <label className="fld">
              <span>Bairro</span>
              <input
                value={form.bairro}
                maxLength={60}
                onChange={(e) => patch({ bairro: e.target.value })}
              />
            </label>
            <div className="estab-grid-3">
              <label className="fld">
                <span>Município</span>
                <input
                  value={form.municipio}
                  maxLength={60}
                  onChange={(e) => patch({ municipio: e.target.value })}
                />
              </label>
              <label className="fld">
                <span>Código IBGE</span>
                <input
                  value={form.codigoIbge}
                  readOnly
                  placeholder="Vem do CEP"
                  title="Preenchido automaticamente pelo CEP"
                />
              </label>
              <label className="fld">
                <span>UF</span>
                <input
                  value={form.uf}
                  maxLength={2}
                  onChange={(e) =>
                    patch({ uf: e.target.value.toUpperCase().slice(0, 2) })
                  }
                />
              </label>
            </div>
          </section>
        ) : null}

        {aba === 'fiscal' ? (
          <>
            <section className="estab-secao">
              <div className="estab-nfce-topo">
                <div>
                  <h2>Emissão de NFC-e</h2>
                  <p className="estab-hint">
                    Desligada = comprovante não fiscal com a frase “NÃO É
                    DOCUMENTO FISCAL”.
                  </p>
                </div>
                <label className={`estab-switch${podeEmitirNfce ? '' : ' bloqueado'}`}>
                  <input
                    type="checkbox"
                    checked={form.emitirNfce}
                    disabled={!podeEmitirNfce && !form.emitirNfce}
                    onChange={(e) => tentarLigarNfce(e.target.checked)}
                  />
                  <span>Emitir NFC-e</span>
                </label>
              </div>

              {!podeEmitirNfce ? (
                <div className="estab-pendencias" role="status">
                  <strong>Falta para emitir NFC-e:</strong>
                  <ul>
                    {faltandoNfce.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="estab-aviso ok">
                  Todos os obrigatórios fiscais estão válidos. Você pode ligar a
                  emissão.
                </p>
              )}

              {certificadoVencendoEm30Dias(form.certificadoValidade) ? (
                <p className="estab-aviso erro">
                  Certificado vence em breve ({form.certificadoValidade}).
                </p>
              ) : null}
            </section>

            <section className="estab-secao">
              <h2>Regime e emissão</h2>
              <div className="estab-grid-2">
                <label className="fld">
                  <span>
                    Regime tributário (CRT) <em className="nfce">NFC-e</em>
                  </span>
                  <select
                    value={form.crt}
                    onChange={(e) =>
                      patch({ crt: e.target.value as Crt | '', emitirNfce: false })
                    }
                  >
                    <option value="">Selecione</option>
                    <option value="1">1 — Simples Nacional</option>
                    <option value="2">2 — Simples com excesso de sublimite</option>
                    <option value="3">3 — Regime Normal</option>
                    <option value="4">4 — MEI (confirmar com contador)</option>
                  </select>
                </label>
                <label className="fld">
                  <span>
                    Ambiente <em className="nfce">NFC-e</em>
                  </span>
                  <select
                    value={form.ambiente}
                    onChange={(e) =>
                      patch({ ambiente: e.target.value as Ambiente })
                    }
                  >
                    <option value="homologacao">Homologação (teste)</option>
                    <option value="producao">Produção</option>
                  </select>
                </label>
              </div>
              <div className="estab-grid-3">
                <label className="fld">
                  <span>
                    Série NFC-e <em className="nfce">NFC-e</em>
                  </span>
                  <input
                    value={form.serieNfce}
                    inputMode="numeric"
                    onChange={(e) =>
                      patch({
                        serieNfce: soDigitos(e.target.value).slice(0, 3),
                        emitirNfce: false,
                      })
                    }
                  />
                </label>
                <label className="fld">
                  <span>
                    Próximo número <em className="nfce">NFC-e</em>
                  </span>
                  {editandoProximo ? (
                    <div className="fld-col">
                      <input
                        value={form.proximoNumero}
                        inputMode="numeric"
                        onChange={(e) =>
                          patch({
                            proximoNumero: soDigitos(e.target.value).slice(0, 9),
                          })
                        }
                      />
                      <input
                        type="password"
                        value={pinProximo}
                        onChange={(e) => setPinProximo(e.target.value)}
                        placeholder="PIN ADMIN"
                      />
                      <div className="fld-row">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            if (pinProximo.trim().length < 4) {
                              setErro('Informe o PIN de ADMIN para alterar.')
                              return
                            }
                            setEditandoProximo(false)
                            setPinProximo('')
                            setOk('Próximo número alterado (auditoria simulada).')
                          }}
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setEditandoProximo(false)
                            setPinProximo('')
                          }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="fld-row">
                      <input value={form.proximoNumero} readOnly />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setEditandoProximo(true)}
                      >
                        Alterar
                      </button>
                    </div>
                  )}
                </label>
                <label className="fld">
                  <span>Série contingência</span>
                  <input
                    value={form.serieContingencia}
                    inputMode="numeric"
                    onChange={(e) =>
                      patch({
                        serieContingencia: soDigitos(e.target.value).slice(0, 3),
                      })
                    }
                  />
                </label>
              </div>
              <label className="estab-check">
                <input
                  type="checkbox"
                  checked={form.contingenciaOffline}
                  onChange={(e) =>
                    patch({ contingenciaOffline: e.target.checked })
                  }
                />
                <span>Contingência offline (padrão ligado)</span>
              </label>
            </section>

            <section className="estab-secao">
              <h2>Credenciais</h2>
              <p className="estab-hint">
                Dados sensíveis ficam criptografados. Depois de salvos não
                reaparecem — só “••• salvo”.
              </p>

              <div className="estab-cert">
                <div>
                  <strong>Certificado digital A1</strong>
                  <p>.pfx ou .p12 — A3 não é suportado.</p>
                  {form.certificadoSalvo ? (
                    <ul className="estab-lista-simples">
                      <li>Arquivo: {form.certificadoNome}</li>
                      <li>CNPJ: {mascaraCnpj(form.certificadoCnpj)}</li>
                      <li>Validade: {form.certificadoValidade}</li>
                    </ul>
                  ) : (
                    <p className="estab-hint">Nenhum certificado carregado.</p>
                  )}
                  <div className="fld-row">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => certRef.current?.click()}
                    >
                      {form.certificadoSalvo ? 'Trocar certificado' : 'Enviar A1'}
                    </button>
                  </div>
                  <input
                    ref={certRef}
                    type="file"
                    accept=".pfx,.p12,application/x-pkcs12"
                    className="escondido"
                    onChange={onCertificado}
                  />
                </div>
              </div>

              <div className="estab-grid-2">
                <label className="fld">
                  <span>
                    Senha do certificado <em className="nfce">NFC-e</em>
                  </span>
                  <input
                    type="password"
                    value={
                      form.senhaCertificadoSalva && !form.senhaCertificado
                        ? '••••••••'
                        : form.senhaCertificado
                    }
                    onChange={(e) =>
                      patch({
                        senhaCertificado: e.target.value,
                        senhaCertificadoSalva: false,
                        emitirNfce: false,
                      })
                    }
                    placeholder={
                      form.senhaCertificadoSalva ? '••• salvo' : 'Senha'
                    }
                    autoComplete="new-password"
                  />
                </label>
                <label className="fld">
                  <span>
                    ID do CSC <em className="nfce">NFC-e</em>
                  </span>
                  <input
                    value={form.idCsc}
                    maxLength={6}
                    onChange={(e) =>
                      patch({
                        idCsc: e.target.value.slice(0, 6),
                        emitirNfce: false,
                      })
                    }
                  />
                </label>
              </div>
              <div className="estab-grid-2">
                <label className="fld">
                  <span>
                    CSC <em className="nfce">NFC-e</em>
                  </span>
                  <input
                    type="password"
                    value={
                      form.cscSalvo && !form.csc ? '••••••••' : form.csc
                    }
                    maxLength={36}
                    onChange={(e) =>
                      patch({
                        csc: e.target.value.slice(0, 36),
                        cscSalvo: false,
                        emitirNfce: false,
                      })
                    }
                    placeholder={form.cscSalvo ? '••• salvo' : 'Código CSC'}
                    autoComplete="new-password"
                  />
                </label>
                <label className="fld">
                  <span>
                    Token Focus NFe <em className="nfce">NFC-e</em>
                  </span>
                  <div className="fld-row">
                    <input
                      type="password"
                      value={
                        form.tokenFocusSalvo && !form.tokenFocus
                          ? '••••••••'
                          : form.tokenFocus
                      }
                      onChange={(e) =>
                        patch({
                          tokenFocus: e.target.value,
                          tokenFocusSalvo: false,
                          conexaoFocusOk: false,
                          emitirNfce: false,
                        })
                      }
                      placeholder={
                        form.tokenFocusSalvo ? '••• salvo' : 'Token da API'
                      }
                      autoComplete="new-password"
                    />
                    <button type="button" className="btn" onClick={testarFocus}>
                      Testar
                    </button>
                  </div>
                </label>
              </div>
              {form.conexaoFocusOk ? (
                <p className="estab-aviso ok">Conexão Focus OK.</p>
              ) : null}
            </section>

            <section className="estab-secao">
              <h2>Contador e XML</h2>
              <div className="estab-grid-2">
                <label className="fld">
                  <span>CPF/CNPJ autorizado a baixar XML</span>
                  <input
                    value={form.cpfCnpjContador}
                    onChange={(e) =>
                      patch({
                        cpfCnpjContador: soDigitos(e.target.value).slice(0, 14),
                      })
                    }
                    inputMode="numeric"
                    placeholder="11 ou 14 dígitos"
                  />
                </label>
                <label className="fld">
                  <span>Nome do contador</span>
                  <input
                    value={form.nomeContador}
                    maxLength={60}
                    onChange={(e) =>
                      patch({ nomeContador: e.target.value.slice(0, 60) })
                    }
                  />
                </label>
              </div>
              <label className="fld">
                <span>E-mail do contador</span>
                <input
                  type="email"
                  value={form.emailContador}
                  onChange={(e) => patch({ emailContador: e.target.value })}
                />
              </label>
            </section>

            <section className="estab-secao">
              <h2>Tributos aproximados e texto</h2>
              <label className="estab-check">
                <input
                  type="checkbox"
                  checked={form.mostrarIbpt}
                  onChange={(e) => patch({ mostrarIbpt: e.target.checked })}
                />
                <span>Mostrar tributos aproximados (IBPT)</span>
              </label>
              {form.mostrarIbpt ? (
                <label className="fld">
                  <span>Token do IBPT</span>
                  <input
                    type="password"
                    value={
                      form.tokenIbptSalvo && !form.tokenIbpt
                        ? '••••••••'
                        : form.tokenIbpt
                    }
                    onChange={(e) =>
                      patch({
                        tokenIbpt: e.target.value,
                        tokenIbptSalvo: false,
                      })
                    }
                    placeholder={form.tokenIbptSalvo ? '••• salvo' : 'Token'}
                    autoComplete="new-password"
                  />
                </label>
              ) : null}
              <label className="fld">
                <span>Observação fiscal / regime especial</span>
                <textarea
                  value={form.observacaoFiscal}
                  maxLength={500}
                  rows={3}
                  onChange={(e) =>
                    patch({ observacaoFiscal: e.target.value.slice(0, 500) })
                  }
                  placeholder="Informações complementares da nota"
                />
              </label>
            </section>
          </>
        ) : null}

        {aba === 'operacao' ? (
          <section className="estab-secao">
            <h2>Operação</h2>
            <p className="estab-hint">Nenhum campo obrigatório — todos têm padrão.</p>
            <div className="estab-grid-3">
              <label className="fld">
                <span>Taxa de serviço (%)</span>
                <input
                  value={form.taxaServico}
                  inputMode="decimal"
                  onChange={(e) => patch({ taxaServico: e.target.value })}
                  placeholder="10"
                />
              </label>
              <label className="fld">
                <span>Taxa de entrega padrão (R$)</span>
                <input
                  value={form.taxaEntregaCentavos}
                  inputMode="decimal"
                  onChange={(e) =>
                    patch({ taxaEntregaCentavos: e.target.value })
                  }
                  placeholder="0,00"
                />
              </label>
              <label className="fld">
                <span>Limite desconto sem PIN (R$)</span>
                <input
                  value={form.limiteDescontoCentavos}
                  inputMode="decimal"
                  onChange={(e) =>
                    patch({ limiteDescontoCentavos: e.target.value })
                  }
                  placeholder="5,00"
                />
              </label>
            </div>
            <label className="fld">
              <span>Largura da impressora</span>
              <select
                value={form.larguraImpressora}
                onChange={(e) =>
                  patch({
                    larguraImpressora: e.target.value as LarguraImpressora,
                  })
                }
              >
                <option value="80">80 mm</option>
                <option value="58">58 mm</option>
              </select>
            </label>
            <label className="fld">
              <span>Mensagem de rodapé</span>
              <textarea
                value={form.mensagemRodape}
                maxLength={200}
                rows={2}
                onChange={(e) =>
                  patch({ mensagemRodape: e.target.value.slice(0, 200) })
                }
                placeholder="Sai no comprovante e na nota"
              />
            </label>

            <div className="estab-horarios">
              <div className="estab-horarios-cab">
                <h3>Horário de funcionamento</h3>
                <button type="button" className="btn" onClick={adicionarHorario}>
                  + Horário
                </button>
              </div>
              {form.horarios.length === 0 ? (
                <p className="estab-hint">Nenhum horário cadastrado.</p>
              ) : (
                <ul className="estab-horarios-lista">
                  {form.horarios.map((h) => (
                    <li key={h.id}>
                      <select
                        value={h.dia}
                        onChange={(e) =>
                          patch({
                            horarios: form.horarios.map((x) =>
                              x.id === h.id ? { ...x, dia: e.target.value } : x,
                            ),
                          })
                        }
                      >
                        {DIAS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={h.abertura}
                        onChange={(e) =>
                          patch({
                            horarios: form.horarios.map((x) =>
                              x.id === h.id
                                ? { ...x, abertura: e.target.value }
                                : x,
                            ),
                          })
                        }
                      />
                      <input
                        type="time"
                        value={h.fechamento}
                        onChange={(e) =>
                          patch({
                            horarios: form.horarios.map((x) =>
                              x.id === h.id
                                ? { ...x, fechamento: e.target.value }
                                : x,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          patch({
                            horarios: form.horarios.filter((x) => x.id !== h.id),
                          })
                        }
                      >
                        Remover
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {erro ? (
          <p className="estab-erro" role="alert">
            {erro}
          </p>
        ) : null}
        {ok ? (
          <p className="estab-ok" role="status">
            {ok}
          </p>
        ) : null}

        <footer className="estab-acoes">
          <button type="submit" className="btn btn-pri">
            Salvar estabelecimento
          </button>
        </footer>
      </form>
    </div>
  )
}
