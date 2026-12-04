/**
 * //@ts-check
 * CRUD de itens, conversões, fichas e inventário — regras de versão da ficha.
 */

import { prisma } from '../../db.js'

function erroHttp(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

/** Lista itens de estoque (filtro opcional). */
export function listarItens(q = {}) {
  return prisma.itemEstoque.findMany({
    where: {
      ...(q.tipo ? { tipo: String(q.tipo).toUpperCase() } : {}),
      ...(q.ativo != null ? { ativo: q.ativo === true || q.ativo === '1' } : {}),
      ...(q.busca
        ? { nome: { contains: String(q.busca) } }
        : {}),
    },
    include: { conversoes: true },
    orderBy: { nome: 'asc' },
  })
}

export function buscarItem(id) {
  return prisma.itemEstoque.findUnique({
    where: { id: Number(id) },
    include: { conversoes: true },
  })
}

export async function criarItem(body) {
  const nome = String(body.nome || '').trim()
  if (!nome) throw erroHttp(400, 'Nome obrigatório')
  const tipo = String(body.tipo || '').toUpperCase()
  if (!['REVENDA', 'INSUMO', 'PREPARO'].includes(tipo)) {
    throw erroHttp(400, 'tipo deve ser REVENDA|INSUMO|PREPARO')
  }
  const unidadeBase = String(body.unidadeBase || 'UN').toUpperCase()
  if (!['G', 'ML', 'UN'].includes(unidadeBase)) {
    throw erroHttp(400, 'unidadeBase deve ser G|ML|UN')
  }
  return prisma.itemEstoque.create({
    data: {
      nome,
      tipo,
      unidadeBase,
      estoqueMinimo: Number(body.estoqueMinimo) || 0,
      ativo: body.ativo !== false,
      custoMedioAtual: Number(body.custoMedioAtual) || 0,
      saldoAtual: 0,
    },
  })
}

export async function atualizarItem(id, body) {
  const data = {}
  if (body.nome != null) data.nome = String(body.nome).trim()
  if (body.estoqueMinimo != null) data.estoqueMinimo = Number(body.estoqueMinimo)
  if (body.ativo != null) data.ativo = Boolean(body.ativo)
  if (body.unidadeBase != null) {
    data.unidadeBase = String(body.unidadeBase).toUpperCase()
  }
  // ! saldoAtual / custoMedioAtual NÃO se editam direto — só via movimentos
  return prisma.itemEstoque.update({ where: { id: Number(id) }, data })
}

export async function criarConversao(itemId, body) {
  const nome = String(body.nome || '').trim()
  const fator = Number(body.fator)
  if (!nome || !Number.isSafeInteger(fator) || fator <= 0) {
    throw erroHttp(400, 'nome e fator (milésimos) obrigatórios')
  }
  return prisma.unidadeConversao.create({
    data: { itemId: Number(itemId), nome, fator },
  })
}

/**
 * Cria nova versão de ficha e desativa a anterior.
 * ! Nunca altera versão existente.
 */
export async function salvarFicha(body) {
  const itens = Array.isArray(body.itens) ? body.itens : []
  if (itens.length === 0) throw erroHttp(400, 'Ficha precisa de ao menos 1 item')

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
      'Informe exatamente um alvo: tamanhoId | tamanhoExtraId | preparoItemId',
    )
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
      include: { itens: true },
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
    include: { itens: { include: { item: true } } },
  })
}

export async function lancarContagem(inventarioId, itemId, saldoContado) {
  const n = Number(saldoContado)
  if (!Number.isSafeInteger(n)) throw erroHttp(400, 'saldoContado inválido')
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

export function sugestaoCompras() {
  // * Itens com saldo < mínimo
  return prisma.itemEstoque.findMany({
    where: { ativo: true },
    orderBy: { nome: 'asc' },
  }).then((itens) =>
    itens
      .filter((i) => i.saldoAtual < i.estoqueMinimo)
      .map((i) => ({
        ...i,
        faltaMilesimos: i.estoqueMinimo - i.saldoAtual,
      })),
  )
}
