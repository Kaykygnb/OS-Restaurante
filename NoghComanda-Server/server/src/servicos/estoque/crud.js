/**
 * //@ts-check
 * CRUD de itens / fichas — regras de UX do balcão (cadastro mínimo, nome único…).
 */

import { prisma } from '../../db.js'
import { entrada, registrarMovimento } from './estoqueService.js'
import {
  centavosParaMicroPorUnidade,
  MILESIMOS_POR_UNIDADE,
} from './numeros.js'

function erroHttp(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

/** Remove acentos e baixa para comparar nomes. */
export function normalizarNome(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

async function nomeDuplicado(nome, excetoId = null) {
  const alvo = normalizarNome(nome)
  const ativos = await prisma.itemEstoque.findMany({
    where: { ativo: true, ...(excetoId ? { id: { not: Number(excetoId) } } : {}) },
    select: { id: true, nome: true },
  })
  return ativos.find((i) => normalizarNome(i.nome) === alvo) || null
}

/** Lista itens de estoque (filtro opcional). */
export function listarItens(q = {}) {
  return prisma.itemEstoque.findMany({
    where: {
      ...(q.tipo ? { tipo: String(q.tipo).toUpperCase() } : {}),
      ...(q.ativo != null ? { ativo: q.ativo === true || q.ativo === '1' } : {}),
      ...(q.categoria ? { categoria: String(q.categoria) } : {}),
      ...(q.busca
        ? {
            OR: [
              { nome: { contains: String(q.busca) } },
              { ean: { contains: String(q.busca) } },
            ],
          }
        : {}),
    },
    include: { conversoes: true },
    orderBy: { nome: 'asc' },
  })
}

export function buscarItem(id) {
  return prisma.itemEstoque.findUnique({
    where: { id: Number(id) },
    include: {
      conversoes: true,
      movimentos: { orderBy: { criadoEm: 'desc' }, take: 50 },
    },
  })
}

/**
 * UC-01 / UC-02 — cadastro rápido ou completo.
 * * Obrigatório: nome, tipo, unidade.
 * * Opcional: conversões, ean, categoria, mínimo, custo e saldo inicial.
 */
export async function criarItem(body, usuarioId = null) {
  const nome = String(body.nome || '').trim()
  if (!nome) throw erroHttp(400, 'Nome obrigatório')
  const tipo = String(body.tipo || '').toUpperCase()
  if (!['REVENDA', 'INSUMO', 'PREPARO'].includes(tipo)) {
    throw erroHttp(400, 'tipo deve ser Revenda, Insumo ou Preparo da casa')
  }
  const unidadeBase = String(body.unidadeBase || 'UN').toUpperCase()
  if (!['G', 'ML', 'UN'].includes(unidadeBase)) {
    throw erroHttp(400, 'Unidade de controle deve ser g, ml ou un')
  }

  const dup = await nomeDuplicado(nome)
  if (dup) {
    throw erroHttp(
      409,
      `Já existe um item ativo chamado "${dup.nome}". Use outro nome ou reative o existente.`,
    )
  }

  if (body.ean) {
    const ean = String(body.ean).trim()
    const eanDup = await prisma.itemEstoque.findFirst({
      where: { ativo: true, ean },
    })
    if (eanDup) {
      throw erroHttp(409, `Código de barras já usado em "${eanDup.nome}"`)
    }
  }

  const custoUnitCentavos = Number(body.custoUnitCentavos) || 0
  const custoMicro =
    body.custoMedioAtual != null
      ? Number(body.custoMedioAtual)
      : centavosParaMicroPorUnidade(custoUnitCentavos)

  const saldoUnidades = Number(body.saldoInicialUnidades)
  const fatorSaldo = Number(body.saldoInicialFator) || MILESIMOS_POR_UNIDADE
  const temSaldo = Number.isFinite(saldoUnidades) && saldoUnidades > 0

  // * Aviso de negócio (front também mostra): saldo sem custo
  const avisoSemCusto = temSaldo && custoMicro <= 0

  const conversoes = Array.isArray(body.conversoes) ? body.conversoes : []

  const criado = await prisma.$transaction(async (tx) => {
    const item = await tx.itemEstoque.create({
      data: {
        nome,
        tipo,
        unidadeBase,
        estoqueMinimo: Number(body.estoqueMinimoMilesimos) || 0,
        ativo: body.ativo !== false,
        categoria: body.categoria ? String(body.categoria).trim() : null,
        ean: body.ean ? String(body.ean).trim() : null,
        custoMedioAtual: custoMicro,
        saldoAtual: 0,
        conversoes: {
          create: conversoes
            .filter((c) => c?.nome && Number(c.fator) > 0)
            .map((c) => ({
              nome: String(c.nome).trim(),
              fator: Number(c.fator),
            })),
        },
      },
      include: { conversoes: true },
    })

    if (temSaldo) {
      await entrada(tx, {
        itemId: item.id,
        quantidadeUnidades: saldoUnidades,
        fatorConversao: fatorSaldo,
        custoUnitMicro: custoMicro,
        motivo: 'Saldo inicial',
        usuarioId,
        origemId: item.id,
      })
    }

    return tx.itemEstoque.findUnique({
      where: { id: item.id },
      include: { conversoes: true },
    })
  })

  return { item: criado, avisoSemCusto }
}

export async function atualizarItem(id, body) {
  const item = await prisma.itemEstoque.findUnique({ where: { id: Number(id) } })
  if (!item) throw erroHttp(404, 'Item não encontrado')

  if (body.nome != null) {
    const nome = String(body.nome).trim()
    const dup = await nomeDuplicado(nome, id)
    if (dup) {
      throw erroHttp(409, `Já existe um item ativo chamado "${dup.nome}"`)
    }
  }

  // ! Unidade de controle bloqueada após qualquer movimentação
  if (body.unidadeBase != null) {
    const movs = await prisma.estoqueMovimento.count({
      where: { itemId: item.id },
    })
    if (movs > 0) {
      throw erroHttp(
        400,
        'A unidade de controle não pode ser alterada depois da primeira movimentação',
      )
    }
  }

  // * Inativar: bloqueia se usado em ficha ativa
  if (body.ativo === false) {
    const fichas = await prisma.fichaItem.findMany({
      where: {
        itemEstoqueId: item.id,
        ficha: { ativa: true },
      },
      include: { ficha: true },
    })
    if (fichas.length) {
      throw erroHttp(
        400,
        `Item usado em ${fichas.length} ficha(s) ativa(s). Ajuste as fichas antes de inativar.`,
      )
    }
    if (item.saldoAtual !== 0) {
      // * Aviso — ainda permite se force=true
      if (!body.forceInativar) {
        throw erroHttp(
          400,
          'Item com saldo diferente de zero. Lance perda/ajuste antes, ou envie forceInativar=true.',
        )
      }
    }
  }

  const data = {}
  if (body.nome != null) data.nome = String(body.nome).trim()
  if (body.estoqueMinimoMilesimos != null) {
    data.estoqueMinimo = Number(body.estoqueMinimoMilesimos)
  }
  if (body.ativo != null) data.ativo = Boolean(body.ativo)
  if (body.unidadeBase != null) {
    data.unidadeBase = String(body.unidadeBase).toUpperCase()
  }
  if (body.categoria !== undefined) {
    data.categoria = body.categoria ? String(body.categoria).trim() : null
  }
  if (body.ean !== undefined) {
    data.ean = body.ean ? String(body.ean).trim() : null
  }

  return prisma.itemEstoque.update({
    where: { id: Number(id) },
    data,
    include: { conversoes: true },
  })
}

export async function criarConversao(itemId, body) {
  const nome = String(body.nome || '').trim()
  const fator = Number(body.fator)
  if (!nome || !Number.isSafeInteger(fator) || fator <= 0) {
    throw erroHttp(400, 'Informe o nome (ex.: fardo) e quantas unidades de controle vale')
  }
  return prisma.unidadeConversao.create({
    data: { itemId: Number(itemId), nome, fator },
  })
}

/**
 * UC-03 — criar/vincular revenda a partir do cardápio (tamanho).
 * Cria item REVENDA + ficha 1 linha (1 un) se ainda não houver.
 */
export async function controlarEstoqueRevenda({
  tamanhoId,
  itemEstoqueId = null,
  nome = null,
}) {
  const tam = await prisma.tamanho.findUnique({
    where: { id: Number(tamanhoId) },
    include: { produto: true },
  })
  if (!tam) throw erroHttp(404, 'Tamanho do cardápio não encontrado')

  const fichaExistente = await prisma.fichaTecnica.findFirst({
    where: { tamanhoId: tam.id, ativa: true },
    include: { itens: true },
  })
  if (fichaExistente) {
    return { ficha: fichaExistente, criada: false }
  }

  return prisma.$transaction(async (tx) => {
    let itemId = itemEstoqueId ? Number(itemEstoqueId) : null
    if (!itemId) {
      const nomeItem = String(nome || tam.produto.nome || tam.nome).trim()
      const item = await tx.itemEstoque.create({
        data: {
          nome: nomeItem,
          tipo: 'REVENDA',
          unidadeBase: 'UN',
          ativo: true,
        },
      })
      itemId = item.id
    }

    const ficha = await tx.fichaTecnica.create({
      data: {
        tamanhoId: tam.id,
        versao: 1,
        ativa: true,
        itens: {
          create: {
            itemEstoqueId: itemId,
            quantidade: MILESIMOS_POR_UNIDADE,
            fatorPerdaPct: 0,
          },
        },
      },
      include: { itens: { include: { itemEstoque: true } } },
    })
    return { ficha, criada: true, itemEstoqueId: itemId }
  })
}

/**
 * Cria nova versão de ficha e desativa a anterior.
 * ! Nunca altera versão existente.
 */
export async function salvarFicha(body) {
  const itens = Array.isArray(body.itens) ? body.itens : []
  if (itens.length === 0) throw erroHttp(400, 'Adicione ao menos um ingrediente')

  const alvo = {
    tamanhoId: body.tamanhoId != null ? Number(body.tamanhoId) : null,
    tamanhoExtraId:
      body.tamanhoExtraId != null ? Number(body.tamanhoExtraId) : null,
    preparoItemId:
      body.preparoItemId != null ? Number(body.preparoItemId) : null,
  }
  const preenchidos = [alvo.tamanhoId, alvo.tamanhoExtraId, alvo.preparoItemId].filter(
    (v) => v != null,
  )
  if (preenchidos.length !== 1) {
    throw erroHttp(
      400,
      'Informe exatamente um alvo: produto/tamanho, adicional ou preparo',
    )
  }

  // * Não aceita item inativo
  for (const i of itens) {
    const it = await prisma.itemEstoque.findUnique({
      where: { id: Number(i.itemEstoqueId) },
    })
    if (!it || !it.ativo) {
      throw erroHttp(400, 'Ficha não pode usar item inativo')
    }
  }

  return prisma.$transaction(async (tx) => {
    const whereAtiva = alvo.tamanhoId
      ? { tamanhoId: alvo.tamanhoId, ativa: true }
      : alvo.tamanhoExtraId
        ? { tamanhoExtraId: alvo.tamanhoExtraId, ativa: true }
        : { preparoItemId: alvo.preparoItemId, ativa: true }

    const atual = await tx.fichaTecnica.findFirst({
      where: whereAtiva,
      orderBy: { versao: 'desc' },
    })
    if (atual) {
      await tx.fichaTecnica.update({
        where: { id: atual.id },
        data: { ativa: false },
      })
    }
    const versao = (atual?.versao || 0) + 1
    return tx.fichaTecnica.create({
      data: {
        ...alvo,
        versao,
        ativa: true,
        itens: {
          create: itens.map((i) => ({
            itemEstoqueId: Number(i.itemEstoqueId),
            quantidade: Number(i.quantidade),
            fatorPerdaPct: Number(i.fatorPerdaPct) || 0,
          })),
        },
      },
      include: { itens: { include: { itemEstoque: true } } },
    })
  })
}

export function listarFichas(q = {}) {
  return prisma.fichaTecnica.findMany({
    where: {
      ...(q.ativas === '1' || q.ativas === true ? { ativa: true } : {}),
      ...(q.tamanhoId ? { tamanhoId: Number(q.tamanhoId) } : {}),
      ...(q.tamanhoExtraId
        ? { tamanhoExtraId: Number(q.tamanhoExtraId) }
        : {}),
      ...(q.preparoItemId ? { preparoItemId: Number(q.preparoItemId) } : {}),
    },
    include: { itens: { include: { itemEstoque: true } } },
    orderBy: [{ versao: 'desc' }],
  })
}

export async function abrirInventario(body = {}) {
  const itemIds = Array.isArray(body.itemIds) ? body.itemIds.map(Number) : null
  const itens = await prisma.itemEstoque.findMany({
    where: {
      ativo: true,
      ...(itemIds ? { id: { in: itemIds } } : {}),
      ...(body.categoria ? { categoria: String(body.categoria) } : {}),
    },
  })
  return prisma.inventario.create({
    data: {
      usuarioId: body.usuarioId != null ? Number(body.usuarioId) : null,
      itens: {
        create: itens.map((i) => ({
          itemId: i.id,
          saldoSistema: i.saldoAtual,
        })),
      },
    },
    include: { itens: { include: { item: { include: { conversoes: true } } } } },
  })
}

export async function lancarContagem(inventarioId, itemId, saldoContado) {
  const n = Number(saldoContado)
  if (!Number.isSafeInteger(n)) throw erroHttp(400, 'Contagem inválida')
  return prisma.inventarioItem.update({
    where: {
      inventarioId_itemId: {
        inventarioId: Number(inventarioId),
        itemId: Number(itemId),
      },
    },
    data: { saldoContado: n },
  })
}

export function listarAlertas(naoLidos = true) {
  return prisma.estoqueAlerta.findMany({
    where: naoLidos ? { lido: false } : undefined,
    include: { item: true },
    orderBy: { criadoEm: 'desc' },
    take: 100,
  })
}

export async function marcarAlertaLido(id) {
  return prisma.estoqueAlerta.update({
    where: { id: Number(id) },
    data: { lido: true },
  })
}

export async function sugestaoCompras() {
  const itens = await prisma.itemEstoque.findMany({
    where: { ativo: true },
    include: { conversoes: true },
    orderBy: { nome: 'asc' },
  })
  return itens
    .filter((i) => i.saldoAtual < i.estoqueMinimo)
    .map((i) => {
      const falta = i.estoqueMinimo - i.saldoAtual
      const preferida = [...(i.conversoes || [])].sort(
        (a, b) => b.fator - a.fator,
      )[0]
      const fator = preferida?.fator || MILESIMOS_POR_UNIDADE
      const qtdCompra = Math.ceil(falta / fator)
      return {
        ...i,
        faltaMilesimos: falta,
        sugeridoCompra: qtdCompra,
        unidadeCompra: preferida?.nome || 'un',
        fatorCompra: fator,
      }
    })
}

/** Cards do painel inicial. */
export async function resumoPainel() {
  const itens = await prisma.itemEstoque.findMany({ where: { ativo: true } })
  const abaixo = itens.filter((i) => i.saldoAtual < i.estoqueMinimo)
  const negativos = itens.filter((i) => i.saldoAtual < 0)
  const valorParadoCentavos = itens.reduce((s, i) => {
    // * (saldo/1000) * (micro/1e6) * 100 = saldo * micro / 1e7
    return s + Math.round((i.saldoAtual * i.custoMedioAtual) / 10_000_000)
  }, 0)

  const semana = new Date()
  semana.setDate(semana.getDate() - 7)
  const perdas = await prisma.estoqueMovimento.findMany({
    where: { tipo: 'PERDA', criadoEm: { gte: semana } },
  })
  const perdasCentavos = perdas.reduce(
    (s, m) => s + Math.abs(m.custoTotalCentavos),
    0,
  )

  const pendentes = await prisma.estoquePerdaPendente.count({
    where: { status: 'PENDENTE' },
  })

  return {
    abaixoMinimo: abaixo.length,
    saldoNegativo: negativos.length,
    valorParadoCentavos,
    perdasSemanaCentavos: perdasCentavos,
    perdasPendentes: pendentes,
    semCusto: itens.filter((i) => i.custoMedioAtual <= 0).length,
  }
}

export { registrarMovimento }
