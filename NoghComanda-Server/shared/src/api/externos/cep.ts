/**
 * CEP → endereço + IBGE. ViaCEP primeiro; BrasilAPI como fallback.
 */

export type DadosCep = {
  cep: string
  logradouro: string
  bairro: string
  municipio: string
  uf: string
  municipioIbge: string
}

function soDigitos(v: string) {
  return String(v ?? '').replace(/\D/g, '')
}

async function viaCep(cep: string): Promise<DadosCep | null> {
  const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
  const data = (await res.json()) as {
    erro?: boolean
    logradouro?: string
    bairro?: string
    localidade?: string
    uf?: string
    ibge?: string
    cep?: string
  }
  if (data.erro) return null
  return {
    cep,
    logradouro: (data.logradouro ?? '').trim(),
    bairro: (data.bairro ?? '').trim(),
    municipio: (data.localidade ?? '').trim(),
    uf: (data.uf ?? '').trim().toUpperCase(),
    municipioIbge: soDigitos(data.ibge ?? '').slice(0, 7),
  }
}

async function brasilApiCep(cep: string): Promise<DadosCep | null> {
  const res = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep}`)
  if (!res.ok) return null
  const data = (await res.json()) as {
    street?: string
    neighborhood?: string
    city?: string
    state?: string
    location?: { ibge?: { code?: string } }
  }
  return {
    cep,
    logradouro: (data.street ?? '').trim(),
    bairro: (data.neighborhood ?? '').trim(),
    municipio: (data.city ?? '').trim(),
    uf: (data.state ?? '').trim().toUpperCase(),
    municipioIbge: soDigitos(data.location?.ibge?.code ?? '').slice(0, 7),
  }
}

export async function consultarCep(cepBruto: string): Promise<DadosCep | null> {
  const cep = soDigitos(cepBruto)
  if (cep.length !== 8) return null
  try {
    const v = await viaCep(cep)
    if (v && (v.logradouro || v.municipioIbge || v.municipio)) return v
  } catch {
    /* tenta fallback */
  }
  try {
    return await brasilApiCep(cep)
  } catch {
    return null
  }
}
