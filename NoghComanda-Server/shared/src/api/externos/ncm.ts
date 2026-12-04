/**
 * NCM / CEST / CFOP via APIs públicas (BrasilAPI + Tabelas Fiscais).
 * Auxiliar de cadastro — não substitui validação fiscal do contador.
 */

export type CestSugestao = {
  codigo: string
  descricao: string
}

export type DadosNcm = {
  codigo: string
  descricao: string
  cests: CestSugestao[]
}

export type DadosCodigoDesc = {
  codigo: string
  descricao: string
}

function soDigitos(v: string) {
  return String(v ?? '').replace(/\D/g, '')
}

function limparDesc(v: unknown) {
  return String(v ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

async function ncmTabelasFiscais(codigo: string): Promise<DadosNcm | null> {
  const res = await fetch(`https://tabelasfiscais.com.br/api/v1/ncm/${codigo}`)
  if (!res.ok) return null
  const j = (await res.json()) as {
    codigo_num?: string
    codigo?: string
    descricao?: string
    cest?: Array<{ cest_num?: string; descricao?: string; segmento?: string }>
  }
  const desc = limparDesc(j.descricao)
  if (!desc) return null
  const cests: CestSugestao[] = []
  const vistos = new Set<string>()
  for (const c of j.cest ?? []) {
    const cod = soDigitos(c.cest_num ?? '').slice(0, 7)
    if (cod.length !== 7 || vistos.has(cod)) continue
    vistos.add(cod)
    cests.push({
      codigo: cod,
      descricao: limparDesc(c.descricao || c.segmento) || cod,
    })
  }
  return {
    codigo: soDigitos(j.codigo_num ?? j.codigo ?? codigo).slice(0, 8),
    descricao: desc,
    cests: cests.slice(0, 8),
  }
}

async function ncmBrasilApi(codigo: string): Promise<DadosNcm | null> {
  const res = await fetch(`https://brasilapi.com.br/api/ncm/v1/${codigo}`)
  if (!res.ok) return null
  const j = (await res.json()) as { codigo?: string; descricao?: string }
  const desc = limparDesc(j.descricao)
  if (!desc) return null
  return {
    codigo: soDigitos(j.codigo ?? codigo).slice(0, 8),
    descricao: desc,
    cests: [],
  }
}

/** Consulta NCM (8 dígitos) + CESTs relacionados quando a tabela tiver. */
export async function consultarNcm(
  codigoBruto: string,
): Promise<DadosNcm | null> {
  const codigo = soDigitos(codigoBruto)
  if (codigo.length !== 8) return null

  try {
    const tf = await ncmTabelasFiscais(codigo)
    if (tf) return tf
  } catch {
    /* fallback */
  }

  try {
    return await ncmBrasilApi(codigo)
  } catch {
    return null
  }
}

/**
 * Busca NCM por texto (nome do produto).
 * Só devolve códigos com 8 dígitos (nível de item na nota).
 */
export async function buscarNcmPorTexto(
  termo: string,
): Promise<DadosCodigoDesc[]> {
  const q = termo.trim()
  if (q.length < 3) return []

  try {
    const res = await fetch(
      `https://brasilapi.com.br/api/ncm/v1?search=${encodeURIComponent(q)}`,
    )
    if (!res.ok) return []
    const lista = (await res.json()) as Array<{
      codigo?: string
      descricao?: string
    }>
    if (!Array.isArray(lista)) return []
    const out: DadosCodigoDesc[] = []
    const vistos = new Set<string>()
    for (const item of lista) {
      const codigo = soDigitos(item.codigo ?? '')
      if (codigo.length !== 8 || vistos.has(codigo)) continue
      const descricao = limparDesc(item.descricao)
      if (!descricao) continue
      vistos.add(codigo)
      out.push({ codigo, descricao })
      if (out.length >= 8) break
    }
    return out
  } catch {
    return []
  }
}

export async function consultarCfop(
  codigoBruto: string,
): Promise<DadosCodigoDesc | null> {
  const codigo = soDigitos(codigoBruto)
  if (codigo.length !== 4) return null
  try {
    const res = await fetch(
      `https://tabelasfiscais.com.br/api/v1/cfop/${codigo}`,
    )
    if (!res.ok) return null
    const j = (await res.json()) as { cfop_num?: string; descricao?: string }
    const descricao = limparDesc(j.descricao)
    if (!descricao) return null
    return { codigo: soDigitos(j.cfop_num ?? codigo).slice(0, 4), descricao }
  } catch {
    return null
  }
}

export async function consultarCest(
  codigoBruto: string,
): Promise<DadosCodigoDesc | null> {
  const codigo = soDigitos(codigoBruto)
  if (codigo.length !== 7) return null
  try {
    const res = await fetch(
      `https://tabelasfiscais.com.br/api/v1/cest/${codigo}`,
    )
    if (!res.ok) return null
    const j = (await res.json()) as {
      cest_num?: string
      descricao?: string
      segmento?: string
    }
    const descricao = limparDesc(j.descricao || j.segmento)
    if (!descricao) return null
    return { codigo: soDigitos(j.cest_num ?? codigo).slice(0, 7), descricao }
  } catch {
    return null
  }
}
