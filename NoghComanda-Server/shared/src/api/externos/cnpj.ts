/**
 * Consulta de CNPJ (auxiliar do formulário Fiscal).
 * Ordem: Focus (via API Nogh → VPS) → Minha Receita → OpenCNPJ → IE (CNPJ.ws).
 */

import { api, ApiError } from '../http'

export type DadosCnpj = {
  cnpj: string
  razaoSocial: string
  nomeFantasia: string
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
  /** CRT sugerido: 4 MEI, 1 Simples; null = sem sinal claro. */
  regimeSugerido: 1 | 4 | null
  inscricaoEstadual: string
  fonte: string
}

function soDigitos(v: string) {
  return String(v ?? '').replace(/\D/g, '')
}

function limpar(v: unknown, max = 60) {
  const s = String(v ?? '').trim()
  if (!s || /^null$/i.test(s)) return ''
  return s.slice(0, max)
}

function telefoneDe(ddd: unknown, num: unknown) {
  const d = soDigitos(String(ddd ?? ''))
  const n = soDigitos(String(num ?? ''))
  if (d.length >= 2 && n.length >= 8) return `${d}${n}`.slice(0, 11)
  if (n.length >= 10) return n.slice(0, 11)
  return ''
}

function regimeDeFlags(mei: unknown, simples: unknown): 1 | 4 | null {
  if (mei === true || mei === 'true' || mei === 1) return 4
  if (simples === true || simples === 'true' || simples === 1) return 1
  return null
}

type Parcial = Partial<DadosCnpj> & { cnpj: string; fonte: string }

async function deMinhaReceita(cnpj: string): Promise<Parcial | null> {
  const res = await fetch(`https://minhareceita.org/${cnpj}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null
  const j = (await res.json()) as Record<string, unknown>
  const tipo = limpar(j.descricao_tipo_de_logradouro, 20)
  const log = limpar(j.logradouro)
  const logradouro = [tipo, log].filter(Boolean).join(' ').trim().slice(0, 60)
  const telRaw = soDigitos(String(j.ddd_telefone_1 ?? ''))
  return {
    cnpj,
    fonte: 'Minha Receita',
    razaoSocial: limpar(j.razao_social),
    nomeFantasia: limpar(j.nome_fantasia),
    cep: soDigitos(String(j.cep ?? '')).slice(0, 8),
    logradouro,
    numero: limpar(j.numero, 60) || 'S/N',
    complemento: limpar(j.complemento),
    bairro: limpar(j.bairro),
    municipio: limpar(j.municipio),
    municipioIbge: soDigitos(String(j.codigo_municipio_ibge ?? '')).slice(0, 7),
    uf: limpar(j.uf, 2).toUpperCase(),
    telefone: telRaw.length >= 10 ? telRaw.slice(0, 11) : '',
    email: limpar(j.email, 120),
    regimeSugerido: regimeDeFlags(j.opcao_pelo_mei, j.opcao_pelo_simples),
    inscricaoEstadual: '',
  }
}

async function deOpenCnpj(cnpj: string): Promise<Parcial | null> {
  const res = await fetch(`https://api.opencnpj.org/${cnpj}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null
  const j = (await res.json()) as Record<string, unknown>
  const tels = Array.isArray(j.telefones) ? j.telefones : []
  const tel0 = (tels[0] ?? {}) as { ddd?: string; numero?: string }
  const simples = j.simples as { optante?: boolean } | boolean | undefined
  const mei = j.mei as { optante?: boolean } | boolean | undefined
  const optSimples =
    typeof simples === 'object' && simples ? simples.optante : simples
  const optMei = typeof mei === 'object' && mei ? mei.optante : mei
  return {
    cnpj,
    fonte: 'OpenCNPJ',
    razaoSocial: limpar(j.razao_social),
    nomeFantasia: limpar(j.nome_fantasia),
    cep: soDigitos(String(j.cep ?? '')).slice(0, 8),
    logradouro: limpar(j.logradouro),
    numero: limpar(j.numero, 60) || 'S/N',
    complemento: limpar(j.complemento),
    bairro: limpar(j.bairro),
    municipio: limpar(j.municipio),
    municipioIbge: soDigitos(
      String(j.codigo_municipio_ibge ?? j.ibge ?? ''),
    ).slice(0, 7),
    uf: limpar(j.uf, 2).toUpperCase(),
    telefone: telefoneDe(tel0.ddd, tel0.numero),
    email: limpar(j.email, 120),
    regimeSugerido: regimeDeFlags(optMei, optSimples),
    inscricaoEstadual: '',
  }
}

/** IE ativa do estado do estabelecimento (quando a API pública devolver). */
async function enriquecerIe(
  cnpj: string,
  uf: string,
): Promise<string> {
  try {
    const res = await fetch(`https://publica.cnpj.ws/cnpj/${cnpj}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return ''
    const j = (await res.json()) as {
      estabelecimento?: {
        inscricoes_estaduais?: Array<{
          inscricao_estadual?: string
          ativo?: boolean
          estado?: { sigla?: string }
        }>
      }
    }
    const lista = j.estabelecimento?.inscricoes_estaduais ?? []
    const ufAlvo = uf.toUpperCase()
    const daUf = lista.find(
      (ie) =>
        ie.ativo !== false &&
        soDigitos(ie.inscricao_estadual ?? '') &&
        (!ufAlvo || ie.estado?.sigla?.toUpperCase() === ufAlvo),
    )
    const qualquer = lista.find(
      (ie) => ie.ativo !== false && soDigitos(ie.inscricao_estadual ?? ''),
    )
    return soDigitos((daUf ?? qualquer)?.inscricao_estadual ?? '').slice(0, 14)
  } catch {
    return ''
  }
}

function completar(p: Parcial): DadosCnpj {
  return {
    cnpj: p.cnpj,
    razaoSocial: p.razaoSocial ?? '',
    nomeFantasia: p.nomeFantasia ?? '',
    cep: p.cep ?? '',
    logradouro: p.logradouro ?? '',
    numero: p.numero ?? '',
    complemento: p.complemento ?? '',
    bairro: p.bairro ?? '',
    municipio: p.municipio ?? '',
    municipioIbge: p.municipioIbge ?? '',
    uf: p.uf ?? '',
    telefone: p.telefone ?? '',
    email: p.email ?? '',
    regimeSugerido: p.regimeSugerido ?? null,
    inscricaoEstadual: p.inscricaoEstadual ?? '',
    fonte: p.fonte,
  }
}

async function deFocus(cnpj: string): Promise<Parcial | null> {
  try {
    const dados = await api<DadosCnpj>(`/externos/cnpj/${cnpj}`)
    if (!dados?.razaoSocial) return null
    return { ...dados, cnpj, fonte: dados.fonte || 'Focus NFe' }
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 0)) {
      return null
    }
    return null
  }
}

/**
 * Busca dados cadastrais do CNPJ.
 * Retorna null se inválido / não encontrado / todas as fontes falharem.
 */
export async function consultarCnpj(cnpjBruto: string): Promise<DadosCnpj | null> {
  const cnpj = soDigitos(cnpjBruto)
  if (cnpj.length !== 14) return null

  let base: Parcial | null = null
  try {
    base = await deFocus(cnpj)
  } catch {
    base = null
  }
  if (!base?.razaoSocial) {
    try {
      base = await deMinhaReceita(cnpj)
    } catch {
      base = null
    }
  }
  if (!base?.razaoSocial) {
    try {
      base = await deOpenCnpj(cnpj)
    } catch {
      base = null
    }
  }
  if (!base?.razaoSocial) return null

  const dados = completar(base)
  if (!dados.inscricaoEstadual) {
    dados.inscricaoEstadual = await enriquecerIe(cnpj, dados.uf)
    if (dados.inscricaoEstadual) {
      dados.fonte = `${dados.fonte} + IE`
    }
  }
  return dados
}
