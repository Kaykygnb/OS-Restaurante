/**
 * //@ts-check
 * Regras numéricas do estoque — sem float.
 *
 * * Quantidade: inteiro em milésimos da unidade base
 *   - 1 UN  = 1000
 *   - 250 g = 250_000 (se base = G) … na prática garda milésimos de G: 250 g = 250000
 * * Dinheiro de movimento: centavos (Int)
 * * Custo médio: micro-reais por 1 unidade base (R$ 1,00 = 1_000_000)
 * * Percentual: pontos-base (1% = 100)
 */

/** @typedef {number} Milesimos */
/** @typedef {number} MicroReais */
/** @typedef {number} Centavos */
/** @typedef {number} PontosBase */

export const MILESIMOS_POR_UNIDADE = 1000
export const MICRO_POR_REAL = 1_000_000
export const PB_POR_PERCENT = 100

/**
 * Aplica fator de perda em pontos-base.
 * ! Ex.: 200 g (=200000 milésimos se base=G com 1g=1000? — usamos milésimos da unidade:
 *   se unidade é G, 1 g = 1000 milésimos → 200 g = 200_000.
 *   perda 20% (2000 pb) → 200_000 * (10000+2000)/10000 = 240_000.
 *
 * @param {Milesimos} quantidade
 * @param {PontosBase} fatorPerdaPct
 * @returns {Milesimos}
 */
export function comPerda(quantidade, fatorPerdaPct = 0) {
  const q = Number(quantidade) || 0
  const p = Number(fatorPerdaPct) || 0
  if (p <= 0) return q
  // * Inteiro: evita float. Divisão truncada pra cima com Math.ceil sobre produto.
  return Math.trunc((q * (10_000 + p)) / 10_000)
}

/**
 * Custo total em centavos a partir de qtd (milésimos) × custo unitário (micro/unidade).
 * Fórmula: centavos = round( (qtd/1000) * (micro/1e6) * 100 )
 *        = round( qtd * micro / 10_000_000 )
 *
 * @param {Milesimos} quantidadeMilesimos
 * @param {MicroReais} custoUnitMicro
 * @returns {Centavos}
 */
export function custoTotalCentavos(quantidadeMilesimos, custoUnitMicro) {
  const q = Math.abs(Number(quantidadeMilesimos) || 0)
  const c = Number(custoUnitMicro) || 0
  return Math.round((q * c) / 10_000_000)
}

/**
 * Novo custo médio ponderado após uma entrada.
 * ! Se saldo antes ≤ 0 → o custo médio vira o da entrada (não mistura com negativo).
 *
 * @param {Milesimos} saldoAntes
 * @param {MicroReais} custoMedioAntes
 * @param {Milesimos} qtdEntrada  (positiva)
 * @param {MicroReais} custoEntrada
 * @returns {MicroReais}
 */
export function novoCustoMedio(
  saldoAntes,
  custoMedioAntes,
  qtdEntrada,
  custoEntrada,
) {
  const saldo = Number(saldoAntes) || 0
  const qtd = Number(qtdEntrada) || 0
  if (qtd <= 0) return Number(custoMedioAntes) || 0
  if (saldo <= 0) return Number(custoEntrada) || 0
  const num =
    BigInt(saldo) * BigInt(custoMedioAntes || 0) +
    BigInt(qtd) * BigInt(custoEntrada || 0)
  const den = BigInt(saldo) + BigInt(qtd)
  return Number(num / den)
}

/**
 * Centavos → micro-reais por unidade (atalho pra entradas manuais em R$).
 * @param {Centavos} centavosPorUnidade
 * @returns {MicroReais}
 */
export function centavosParaMicroPorUnidade(centavosPorUnidade) {
  // * R$ 3,40 = 340 centavos = 3_400_000 micro
  return Math.round(Number(centavosPorUnidade) || 0) * 10_000
}
