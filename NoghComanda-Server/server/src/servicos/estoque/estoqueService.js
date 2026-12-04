/**
 * //@ts-check
 * Serviço único de estoque (v1).
 *
 * * Sem triggers de banco — tudo aqui.
 * * Toda função que mexe em saldo recebe `tx` (transação Prisma) para
 *   rodar junto com a gravação do pedido.
 * * O livro-razão (`estoqueMovimento`) é a verdade; `saldoAtual`/`custoMedioAtual`
 *   são cache atualizado na mesma transação.
 *
 * Better Comments:
 * * = regra importante
 * ! = cuidado / nunca fazer
 * ? = ponto de atenção para juniors
 */

import {
  comPerda,
  custoTotalCentavos,
  novoCustoMedio,
  MILESIMOS_POR_UNIDADE,
} from './numeros.js'

/** origemId cabe em Int SQLite — Date.now() estoura. */
function origemIdSeguro() {
  return Math.floor(Math.random() * 2_000_000_000) + 1
}

/**
 * @typedef {import('@prisma/client').Prisma.TransactionClient} Tx
 * @typedef {{ itemEstoqueId: number, quantidade: number, fichaId?: number|null }} LinhaBaixa
 */

function erroHttp(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

/**
 * Insere um movimento e atualiza o cache do item.
 * ! Nunca UPDATE/DELETE em estoqueMovimento — só INSERT.
 *
 * @param {Tx} tx
 * @param {object} p
 */
async function registrarMovimento(tx, p) {
  const quantidade = Number(p.quantidade)
  if (!Number.isSafeInteger(quantidade) || quantidade === 0) {
    throw erroHttp(400, 'Quantidade de movimento inválida')
  }

  const item = await tx.itemEstoque.findUnique({ where: { id: p.itemId } })
  if (!item) throw erroHttp(404, `Item de estoque #${p.itemId} não encontrado`)

  const custoUnitMicro = Number(p.custoUnitMicro ?? item.custoMedioAtual) || 0
  const total = custoTotalCentavos(quantidade, custoUnitMicro)

  // * Idempotência: unique (origemTipo, origemId, itemId, tipo)
  try {
    await tx.estoqueMovimento.create({
      data: {
        itemId: p.itemId,
        localId: null,
        tipo: p.tipo,
        quantidade,
        custoUnitMicro,
        custoTotalCentavos: Math.sign(quantidade) * total,
        motivo: p.motivo ?? null,
        origemTipo: p.origemTipo,
        origemId: p.origemId,
        usuarioId: p.usuarioId ?? null,
        estornoDeId: p.estornoDeId ?? null,
      },
    })
  } catch (err) {
    // * Unique violado = já baixou esse pedido/item — idempotente, ignora
    if (err && err.code === 'P2002') return { idempotente: true, item }
    throw err
  }

  const saldoAntes = item.saldoAtual
  let custoMedio = item.custoMedioAtual

  if (quantidade > 0) {
    custoMedio = novoCustoMedio(
      saldoAntes,
      item.custoMedioAtual,
      quantidade,
      custoUnitMicro,
    )
  }
  // * Saídas usam o custo médio do momento (já capturado em custoUnitMicro)

  const saldoDepois = saldoAntes + quantidade
  await tx.itemEstoque.update({
    where: { id: item.id },
    data: {
      saldoAtual: saldoDepois,
      custoMedioAtual: custoMedio,
    },
  })

  // * Venda nunca trava: saldo negativo gera alerta
  if (saldoDepois < 0) {
    await tx.estoqueAlerta.create({
      data: {
        itemId: item.id,
        tipo: 'SALDO_NEGATIVO',
        mensagem: `${item.nome}: saldo ${saldoDepois} milésimos após ${p.tipo}`,
      },
    })
  } else if (saldoDepois < item.estoqueMinimo) {
    await tx.estoqueAlerta.create({
      data: {
        itemId: item.id,
        tipo: 'ABAIXO_MINIMO',
        mensagem: `${item.nome}: saldo ${saldoDepois} < mínimo ${item.estoqueMinimo}`,
      },
    })
  }

  return { idempotente: false, item, saldoDepois, custoMedio }
}

/**
 * Carrega ficha ativa de um tamanho (produto) ou tamanhoExtra (adicional).
 * @param {Tx} tx
 * @param {{ tamanhoId?: number|null, tamanhoExtraId?: number|null }} alvo
 */
export async function fichaAtivaDe(tx, alvo) {
  if (alvo.tamanhoId) {
    return tx.fichaTecnica.findFirst({
      where: { tamanhoId: alvo.tamanhoId, ativa: true },
      include: { itens: true },
      orderBy: { versao: 'desc' },
    })
  }
  if (alvo.tamanhoExtraId) {
    return tx.fichaTecnica.findFirst({
      where: { tamanhoExtraId: alvo.tamanhoExtraId, ativa: true },
      include: { itens: true },
      orderBy: { versao: 'desc' },
    })
  }
  return null
}

/**
 * Explode ficha(s) de um tamanho vendável × quantidade de venda.
 * * Combos: resolve cada componente via produtoComboItem + ficha do tamanho.
 * * Adicionais: cada tamanhoExtra com ficha própria.
 * * Aplica fator de perda por linha.
 *
 * @param {Tx} tx
 * @param {{ tamanhoId: number, quantidade: number, extras?: Array<{ tamanhoExtraId: number, quantidade: number }> }} alvo
 * @returns {Promise<{ linhas: LinhaBaixa[], fichaPrincipalId: number|null }>}
 */
export async function explodirFicha(tx, alvo) {
  /** @type {Map<number, LinhaBaixa>} */
  const mapa = new Map()
  let fichaPrincipalId = null

  function acumular(itemEstoqueId, qtd, fichaId) {
    const prev = mapa.get(itemEstoqueId)
    if (prev) {
      prev.quantidade += qtd
    } else {
      mapa.set(itemEstoqueId, {
        itemEstoqueId,
        quantidade: qtd,
        fichaId: fichaId ?? null,
      })
    }
  }

  async function explodirUmaFicha(ficha, multiplicador) {
    if (!ficha) return
    for (const linha of ficha.itens) {
      const qtd = comPerda(linha.quantidade, linha.fatorPerdaPct) * multiplicador
      acumular(linha.itemEstoqueId, qtd, ficha.id)
    }
  }

  const tamanho = await tx.tamanho.findUnique({
    where: { id: alvo.tamanhoId },
    include: {
      produto: {
        include: {
          comboItens: true,
        },
      },
    },
  })
  if (!tamanho) throw erroHttp(404, `Tamanho #${alvo.tamanhoId} não encontrado`)

  const qtdVenda = Number(alvo.quantidade) || 1
  const fichaTam = await fichaAtivaDe(tx, { tamanhoId: tamanho.id })
  if (fichaTam) {
    fichaPrincipalId = fichaTam.id
    await explodirUmaFicha(fichaTam, qtdVenda)
  }

  // * Combo: explode a ficha de cada componente × qtd no combo × qtd vendida
  if (tamanho.produto.tipo === 'COMBO') {
    for (const comp of tamanho.produto.comboItens) {
      const fichaComp = await fichaAtivaDe(tx, { tamanhoId: comp.tamanhoId })
      await explodirUmaFicha(fichaComp, qtdVenda * (comp.quantidade || 1))
      if (!fichaPrincipalId && fichaComp) fichaPrincipalId = fichaComp.id
    }
  }

  for (const ex of alvo.extras || []) {
    if (!ex.tamanhoExtraId) continue
    const fichaEx = await fichaAtivaDe(tx, {
      tamanhoExtraId: ex.tamanhoExtraId,
    })
    await explodirUmaFicha(fichaEx, qtdVenda * (Number(ex.quantidade) || 1))
  }

  return { linhas: [...mapa.values()], fichaPrincipalId }
}

/**
 * Baixa estoque ao enviar item do pedido (status "Enviado").
 * * Grava fichaVersaoId + cmvCentavos no pedidoItem na mesma transação.
 * * Nunca trava a venda por falta de estoque.
 *
 * @param {Tx} tx
 * @param {{ pedidoItemId: number, tamanhoId: number|null, quantidade: number, extras: Array<{tamanhoExtraId:number|null, quantidade:number}>, usuarioId?: number|null }} p
 */
export async function baixarVenda(tx, p) {
  if (!p.tamanhoId) {
    // * Serviço / item sem tamanho → não mexe estoque
    return { baixou: false, cmvCentavos: 0, fichaVersaoId: null }
  }

  const { linhas, fichaPrincipalId } = await explodirFicha(tx, {
    tamanhoId: p.tamanhoId,
    quantidade: p.quantidade,
    extras: (p.extras || [])
      .filter((e) => e.tamanhoExtraId)
      .map((e) => ({
        tamanhoExtraId: /** @type {number} */ (e.tamanhoExtraId),
        quantidade: e.quantidade || 1,
      })),
  })

  if (linhas.length === 0) {
    // * Sem ficha = serviço (taxa, couvert…) — ok, não mexe
    return { baixou: false, cmvCentavos: 0, fichaVersaoId: null }
  }

  let cmv = 0
  for (const linha of linhas) {
    const item = await tx.itemEstoque.findUnique({
      where: { id: linha.itemEstoqueId },
    })
    const custoUnit = item?.custoMedioAtual || 0
    cmv += custoTotalCentavos(linha.quantidade, custoUnit)

    await registrarMovimento(tx, {
      itemId: linha.itemEstoqueId,
      tipo: 'BAIXA_VENDA',
      quantidade: -linha.quantidade,
      custoUnitMicro: custoUnit,
      origemTipo: 'PEDIDO_ITEM',
      origemId: p.pedidoItemId,
      usuarioId: p.usuarioId ?? null,
      motivo: `Baixa venda item #${p.pedidoItemId}`,
    })
  }

  await tx.pedidoItem.update({
    where: { id: p.pedidoItemId },
    data: {
      fichaVersaoId: fichaPrincipalId,
      cmvCentavos: cmv,
    },
  })

  return { baixou: true, cmvCentavos: cmv, fichaVersaoId: fichaPrincipalId }
}

/**
 * Estorno das baixas de um pedidoItem (cancelamento em Enviado / devolver).
 * ! Nunca apaga movimento — cria inverso com estornoDeId.
 *
 * @param {Tx} tx
 * @param {{ pedidoItemId: number, usuarioId?: number|null, motivo?: string }} p
 */
export async function estornarVenda(tx, p) {
  const originais = await tx.estoqueMovimento.findMany({
    where: {
      origemTipo: 'PEDIDO_ITEM',
      origemId: p.pedidoItemId,
      tipo: 'BAIXA_VENDA',
    },
  })

  for (const mov of originais) {
    await registrarMovimento(tx, {
      itemId: mov.itemId,
      tipo: 'ESTORNO_VENDA',
      quantidade: -mov.quantidade, // * baixa era negativa → estorno positivo
      custoUnitMicro: mov.custoUnitMicro,
      origemTipo: 'PEDIDO_ITEM',
      origemId: p.pedidoItemId,
      usuarioId: p.usuarioId ?? null,
      estornoDeId: mov.id,
      motivo: p.motivo || `Estorno item #${p.pedidoItemId}`,
    })
  }
  return { estornados: originais.length }
}

/**
 * Mantém a baixa (já feita) e registra alerta de perda no cancelamento.
 * * Spec: Pronto/Entregue → não devolve; só documenta a perda com motivo.
 *
 * @param {Tx} tx
 * @param {{ pedidoItemId: number, usuarioId?: number|null, motivo: string }} p
 */
export async function registrarPerdaDeCancelamento(tx, p) {
  const originais = await tx.estoqueMovimento.findMany({
    where: {
      origemTipo: 'PEDIDO_ITEM',
      origemId: p.pedidoItemId,
      tipo: 'BAIXA_VENDA',
    },
  })

  for (const mov of originais) {
    await tx.estoqueAlerta.create({
      data: {
        itemId: mov.itemId,
        tipo: 'PERDA_CANCELAMENTO',
        mensagem: `Item pedido #${p.pedidoItemId}: ${p.motivo || 'perda no cancelamento'}`,
      },
    })
  }
  return { perdas: originais.length }
}

/**
 * Entrada manual (compra / ajuste positivo).
 * @param {Tx} tx
 * @param {object} p
 */
export async function entrada(tx, p) {
  const fator = p.fatorConversao || MILESIMOS_POR_UNIDADE
  const qtd = Math.round(Number(p.quantidadeUnidades) * fator)
  if (qtd <= 0) throw erroHttp(400, 'Quantidade deve ser positiva')

  return registrarMovimento(tx, {
    itemId: p.itemId,
    tipo: 'ENTRADA',
    quantidade: qtd,
    custoUnitMicro: p.custoUnitMicro,
    origemTipo: 'MANUAL',
    origemId: p.origemId ?? origemIdSeguro(),
    usuarioId: p.usuarioId ?? null,
    motivo: p.motivo || 'Entrada manual',
  })
}

/**
 * Perda com motivo obrigatório.
 */
export async function registrarPerda(tx, p) {
  if (!p.motivo || String(p.motivo).trim().length < 3) {
    throw erroHttp(400, 'Motivo da perda é obrigatório')
  }
  const qtd = Math.abs(Number(p.quantidadeMilesimos))
  return registrarMovimento(tx, {
    itemId: p.itemId,
    tipo: 'PERDA',
    quantidade: -qtd,
    custoUnitMicro: undefined,
    origemTipo: 'MANUAL',
    origemId: p.origemId ?? origemIdSeguro(),
    usuarioId: p.usuarioId ?? null,
    motivo: p.motivo,
  })
}

export async function registrarConsumoInterno(tx, p) {
  const qtd = Math.abs(Number(p.quantidadeMilesimos))
  return registrarMovimento(tx, {
    itemId: p.itemId,
    tipo: 'CONSUMO_INTERNO',
    quantidade: -qtd,
    custoUnitMicro: undefined,
    origemTipo: 'MANUAL',
    origemId: p.origemId ?? origemIdSeguro(),
    usuarioId: p.usuarioId ?? null,
    motivo: p.motivo || 'Consumo interno',
  })
}

/**
 * Produz preparo: baixa insumos da ficha do preparo + entrada do preparo.
 * * Custo do preparo = soma dos custos baixados ÷ quantidade produzida (unidades).
 *
 * @param {Tx} tx
 * @param {{ preparoItemId: number, quantidadeMilesimos: number, usuarioId?: number|null }} p
 */
export async function produzir(tx, p) {
  const preparo = await tx.itemEstoque.findUnique({
    where: { id: p.preparoItemId },
  })
  if (!preparo || preparo.tipo !== 'PREPARO') {
    throw erroHttp(400, 'Item precisa ser do tipo PREPARO')
  }

  // * Ficha ativa ligada ao preparo (receita de produção)
  const ficha =
    p.fichaId != null
      ? await tx.fichaTecnica.findUnique({
          where: { id: p.fichaId },
          include: { itens: true },
        })
      : await tx.fichaTecnica.findFirst({
          where: { preparoItemId: preparo.id, ativa: true },
          include: { itens: true },
          orderBy: { versao: 'desc' },
        })
  if (!ficha) throw erroHttp(404, 'Ficha de produção do preparo não encontrada')

  const qtdProd = Math.abs(Number(p.quantidadeMilesimos))
  if (qtdProd <= 0) throw erroHttp(400, 'Quantidade inválida')

  // * Multiplicador: ficha expressa receita para 1 unidade base (1000 milésimos)
  const mult = qtdProd / MILESIMOS_POR_UNIDADE
  let custoTotalMicroUnidade = 0
  let somaCustoCentavos = 0
  const origemId = p.origemId ?? origemIdSeguro()

  for (const linha of ficha.itens) {
    const qtd = Math.round(
      comPerda(linha.quantidade, linha.fatorPerdaPct) * mult,
    )
    const insumo = await tx.itemEstoque.findUnique({
      where: { id: linha.itemEstoqueId },
    })
    const custoUnit = insumo?.custoMedioAtual || 0
    somaCustoCentavos += custoTotalCentavos(qtd, custoUnit)
    await registrarMovimento(tx, {
      itemId: linha.itemEstoqueId,
      tipo: 'PRODUCAO_BAIXA',
      quantidade: -qtd,
      custoUnitMicro: custoUnit,
      origemTipo: 'PRODUCAO',
      origemId,
      usuarioId: p.usuarioId ?? null,
      motivo: `Produção preparo #${preparo.id}`,
    })
  }

  // * Custo unitário do preparo em micro = (centavos totais / unidades) * 10000
  const unidades = qtdProd / MILESIMOS_POR_UNIDADE
  const custoUnitPreparo =
    unidades > 0
      ? Math.round((somaCustoCentavos / unidades) * 10_000)
      : 0
  custoTotalMicroUnidade = custoUnitPreparo

  await registrarMovimento(tx, {
    itemId: preparo.id,
    tipo: 'PRODUCAO_ENTRADA',
    quantidade: qtdProd,
    custoUnitMicro: custoTotalMicroUnidade,
    origemTipo: 'PRODUCAO',
    origemId,
    usuarioId: p.usuarioId ?? null,
    motivo: `Entrada produção #${preparo.id}`,
  })

  return { origemId, custoUnitMicro: custoTotalMicroUnidade, somaCustoCentavos }
}

/**
 * Fecha inventário: AJUSTE_INVENTARIO por diferença ≠ 0.
 * @param {Tx} tx
 * @param {{ inventarioId: number, usuarioId?: number|null }} p
 */
export async function fecharInventario(tx, p) {
  const inv = await tx.inventario.findUnique({
    where: { id: p.inventarioId },
    include: { itens: { include: { item: true } } },
  })
  if (!inv) throw erroHttp(404, 'Inventário não encontrado')
  if (inv.status === 'FECHADO') throw erroHttp(400, 'Inventário já fechado')

  let totalCentavos = 0
  for (const linha of inv.itens) {
    if (linha.saldoContado == null) {
      throw erroHttp(400, `Item #${linha.itemId} sem contagem`)
    }
    const diff = linha.saldoContado - linha.saldoSistema
    const valor = custoTotalCentavos(diff, linha.item.custoMedioAtual)
    await tx.inventarioItem.update({
      where: { id: linha.id },
      data: {
        diferenca: diff,
        valorDiferencaCentavos: valor,
      },
    })
    if (diff !== 0) {
      await registrarMovimento(tx, {
        itemId: linha.itemId,
        tipo: 'AJUSTE_INVENTARIO',
        quantidade: diff,
        custoUnitMicro: linha.item.custoMedioAtual,
        origemTipo: 'INVENTARIO',
        origemId: inv.id,
        usuarioId: p.usuarioId ?? null,
        motivo: `Inventário #${inv.id}`,
      })
      totalCentavos += valor
    }
  }

  await tx.inventario.update({
    where: { id: inv.id },
    data: { status: 'FECHADO', fechadoEm: new Date() },
  })
  return { totalDiferencaCentavos: totalCentavos }
}

/**
 * Reconstrói saldoAtual e custoMedioAtual a partir do livro-razão.
 * @param {Tx} tx
 * @param {number} [itemId] se omitido, todos
 */
export async function recalcularSaldos(tx, itemId) {
  const itens = await tx.itemEstoque.findMany({
    where: itemId ? { id: itemId } : undefined,
  })
  const resultados = []

  for (const item of itens) {
    const movs = await tx.estoqueMovimento.findMany({
      where: { itemId: item.id },
      orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }],
    })
    let saldo = 0
    let custo = 0
    for (const m of movs) {
      if (m.quantidade > 0) {
        custo = novoCustoMedio(saldo, custo, m.quantidade, m.custoUnitMicro)
      }
      saldo += m.quantidade
    }
    await tx.itemEstoque.update({
      where: { id: item.id },
      data: { saldoAtual: saldo, custoMedioAtual: custo },
    })
    resultados.push({ itemId: item.id, saldoAtual: saldo, custoMedioAtual: custo })
  }
  return resultados
}

export { registrarMovimento, MILESIMOS_POR_UNIDADE }
