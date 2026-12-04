/**
 * Testes unitários das regras numéricas (§9 custo médio / perda).
 */
import { describe, expect, it } from 'vitest'
import {
  comPerda,
  custoTotalCentavos,
  novoCustoMedio,
  centavosParaMicroPorUnidade,
  MILESIMOS_POR_UNIDADE,
} from './numeros.js'

describe('comPerda', () => {
  it('ficha com perda 20% (2000 pb): 200000 → 240000', () => {
    // * 200 g em milésimos de G (1 g = 1000) = 200_000; +20% = 240_000
    expect(comPerda(200_000, 2000)).toBe(240_000)
  })

  it('sem perda devolve igual', () => {
    expect(comPerda(1000, 0)).toBe(1000)
  })
})

describe('custo médio', () => {
  it('10 un a R$3 + 20 un a R$3,60 → R$3,40', () => {
    const c3 = centavosParaMicroPorUnidade(300) // 3,00
    const c36 = centavosParaMicroPorUnidade(360) // 3,60
    const saldo = 10 * MILESIMOS_POR_UNIDADE
    const entrada = 20 * MILESIMOS_POR_UNIDADE
    const novo = novoCustoMedio(saldo, c3, entrada, c36)
    expect(novo).toBe(centavosParaMicroPorUnidade(340))
  })

  it('saldo negativo: custo vira o da entrada', () => {
    const c36 = centavosParaMicroPorUnidade(360)
    const novo = novoCustoMedio(
      -3 * MILESIMOS_POR_UNIDADE,
      centavosParaMicroPorUnidade(300),
      12 * MILESIMOS_POR_UNIDADE,
      c36,
    )
    expect(novo).toBe(c36)
  })
})

describe('custoTotalCentavos', () => {
  it('2 un × custo médio R$3 → 600 centavos', () => {
    const micro = centavosParaMicroPorUnidade(300)
    expect(custoTotalCentavos(2 * MILESIMOS_POR_UNIDADE, micro)).toBe(600)
  })
})
