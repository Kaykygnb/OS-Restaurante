/**
 * Formatação "língua do balcão" — nunca mostrar milésimos ao usuário.
 */

export type ConversaoUi = { nome: string; fator: number }

/** Micro-reais → R$ */
export function formatarMicroEmReais(micro: number): string {
  return (Number(micro || 0) / 1_000_000).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function formatarCentavos(centavos: number): string {
  return (Number(centavos || 0) / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

/**
 * Ex.: 34000 milésimos + fardo=12000 → "2 fardos e 10 un"
 * G/ML: "2,4 kg" / "1,5 L"
 */
export function formatarQuantidadeLegivel(
  milesimos: number,
  unidadeBase: string,
  conversoes: ConversaoUi[] = [],
): string {
  const q = Number(milesimos) || 0
  const abs = Math.abs(q)
  const sinal = q < 0 ? '−' : ''
  const base = String(unidadeBase || 'UN').toUpperCase()

  if (base === 'G') {
    if (abs >= 1_000_000) {
      return `${sinal}${(abs / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} kg`
    }
    return `${sinal}${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} g`
  }
  if (base === 'ML') {
    if (abs >= 1_000_000) {
      return `${sinal}${(abs / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} L`
    }
    return `${sinal}${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} ml`
  }

  // * UN: tenta a maior conversão (fardo/caixa) que caiba
  const ordenadas = [...conversoes]
    .filter((c) => c.fator > 0)
    .sort((a, b) => b.fator - a.fator)

  if (ordenadas.length > 0) {
    const principal = ordenadas[0]
    const pacotes = Math.floor(abs / principal.fator)
    const resto = abs % principal.fator
    const unRestantes = Math.round(resto / 1000)
    const partes: string[] = []
    if (pacotes > 0) {
      partes.push(
        `${pacotes} ${principal.nome}${pacotes > 1 && !/s$/i.test(principal.nome) ? 's' : ''}`,
      )
    }
    if (unRestantes > 0) {
      partes.push(`${unRestantes} un`)
    }
    if (partes.length) return sinal + partes.join(' e ')
  }

  const uns = abs / 1000
  return `${sinal}${uns.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} un`
}

/** Situação visual do saldo vs mínimo. */
export function situacaoSaldo(
  saldo: number,
  minimo: number,
): 'ok' | 'perto' | 'baixo' | 'negativo' {
  if (saldo < 0) return 'negativo'
  if (saldo < minimo) return 'baixo'
  if (minimo > 0 && saldo <= minimo * 1.2) return 'perto'
  return 'ok'
}

/** Converte valor digitado na unidade escolhida → milésimos. */
export function paraMilesimos(
  quantidade: number,
  fatorConversao = 1000,
): number {
  return Math.round(Number(quantidade) * Number(fatorConversao || 1000))
}
