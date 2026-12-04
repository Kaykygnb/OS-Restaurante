/**
 * Mesas do salão.
 * Ocupada = venda ABERTA com pelo menos 1 item ativo.
 * Venda aberta sem itens não conta (não existe rascunho).
 */

import { prisma } from '../db.js';
import { erroHttp, pegarCampos } from '../util/singleton.js';

/** Tem produto lançado (pedido não cancelado + item não cancelado). */
export function vendaTemProduto(venda) {
  for (const pedido of venda.pedidos ?? []) {
    if (pedido.status === 'CANCELADO') continue;
    for (const item of pedido.itens ?? []) {
      if (!item.cancelado) return true;
    }
  }
  return false;
}

async function carregarVendasAbertasPorMesa(mesaIds) {
  if (!mesaIds.length) return new Map();
  const vendas = await prisma.venda.findMany({
    where: { mesaId: { in: mesaIds }, status: 'ABERTA' },
    include: {
      pedidos: {
        include: { itens: { select: { id: true, cancelado: true } } },
      },
    },
    orderBy: { id: 'desc' },
  });
  const mapa = new Map();
  for (const v of vendas) {
    if (!v.mesaId) continue;
    const lista = mapa.get(v.mesaId) ?? [];
    lista.push(v);
    mapa.set(v.mesaId, lista);
  }
  return mapa;
}

/**
 * Cancela vendas ABERTAS sem itens (não existe rascunho).
 * @param {number | null} [mesaId] — se informado, só daquela mesa; senão, todas.
 * @returns {number} quantas cancelou
 */
export async function limparVendasVazias(mesaId = null, tx = prisma) {
  const abertas = await tx.venda.findMany({
    where: {
      status: 'ABERTA',
      ...(mesaId != null ? { mesaId } : {}),
    },
    include: {
      pedidos: { include: { itens: { select: { cancelado: true } } } },
    },
  });
  let n = 0;
  for (const v of abertas) {
    if (vendaTemProduto(v)) continue;
    await tx.venda.update({
      where: { id: v.id },
      data: {
        status: 'CANCELADA',
        canceladoEm: new Date(),
        canceladoMotivo: 'Sem itens — cancelada automaticamente (não há rascunho)',
      },
    });
    n += 1;
  }
  return n;
}

/** @deprecated use limparVendasVazias */
export async function limparVendasVaziasMesa(mesaId, tx = prisma) {
  return limparVendasVazias(mesaId, tx);
}

function serializarMesa(mesa, vendasAbertas = []) {
  const comProduto = vendasAbertas.find((v) => vendaTemProduto(v)) ?? null;
  return {
    id: mesa.id,
    numero: mesa.numero,
    nome: mesa.nome,
    alias: mesa.nome,
    status: mesa.status,
    ordem: mesa.ordem,
    createdAt: mesa.createdAt,
    updatedAt: mesa.updatedAt,
    ocupacao: comProduto ? 'OCUPADA' : 'LIVRE',
    vendaId: comProduto?.id ?? null,
    vendaCodigo: comProduto?.codigo ?? null,
  };
}

export async function listarMesas({ todas = false } = {}) {
  const mesas = await prisma.mesa.findMany({
    where: todas ? {} : { status: true },
    orderBy: [{ ordem: 'asc' }, { numero: 'asc' }],
  });
  const mapa = await carregarVendasAbertasPorMesa(mesas.map((m) => m.id));
  return mesas.map((m) => serializarMesa(m, mapa.get(m.id) ?? []));
}

export async function criarMesa(body = {}) {
  const numero = Number(body.numero);
  if (!Number.isSafeInteger(numero) || numero < 1) {
    throw erroHttp(400, 'numero da mesa inválido');
  }
  const alias =
    body.alias !== undefined
      ? String(body.alias).trim() || null
      : body.nome !== undefined
        ? String(body.nome).trim() || null
        : undefined;

  const existe = await prisma.mesa.findUnique({ where: { numero } });
  if (existe?.status) {
    throw erroHttp(409, `Já existe a mesa ${numero}`);
  }
  if (existe && !existe.status) {
    const reativada = await prisma.mesa.update({
      where: { id: existe.id },
      data: {
        status: true,
        nome: alias !== undefined ? alias : existe.nome,
        ordem: body.ordem ?? existe.ordem,
      },
    });
    return serializarMesa(reativada, []);
  }
  const criada = await prisma.mesa.create({
    data: {
      numero,
      nome: alias ?? null,
      ordem: Number.isSafeInteger(Number(body.ordem))
        ? Number(body.ordem)
        : numero,
      status: true,
    },
  });
  return serializarMesa(criada, []);
}

export async function atualizarMesa(id, body = {}) {
  const atual = await prisma.mesa.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Mesa não encontrada');

  const data = pegarCampos(body, ['nome', 'alias', 'ordem', 'status', 'numero']);
  if (data.alias !== undefined) {
    data.nome = String(data.alias).trim() || null;
    delete data.alias;
  } else if (data.nome !== undefined) {
    data.nome = String(data.nome).trim() || null;
  }
  if (data.status !== undefined) data.status = Boolean(data.status);
  if (data.ordem !== undefined) {
    const n = Number(data.ordem);
    if (!Number.isSafeInteger(n)) throw erroHttp(400, 'ordem inválida');
    data.ordem = n;
  }
  if (data.numero !== undefined) {
    const n = Number(data.numero);
    if (!Number.isSafeInteger(n) || n < 1) throw erroHttp(400, 'numero inválido');
    const conflito = await prisma.mesa.findFirst({
      where: { numero: n, id: { not: id }, status: true },
    });
    if (conflito) throw erroHttp(409, `Já existe a mesa ${n}`);
    data.numero = n;
  }

  if (data.status === false) {
    const mapa = await carregarVendasAbertasPorMesa([id]);
    const ocupada = (mapa.get(id) ?? []).some((v) => vendaTemProduto(v));
    if (ocupada) {
      throw erroHttp(400, 'Não dá para desativar mesa ocupada');
    }
    await limparVendasVaziasMesa(id);
  }

  const atualizada = await prisma.mesa.update({ where: { id }, data });
  const mapa = await carregarVendasAbertasPorMesa([id]);
  return serializarMesa(atualizada, mapa.get(id) ?? []);
}

export async function desativarMesa(id) {
  return atualizarMesa(id, { status: false });
}

/**
 * Garante mesas 1..N ativas. Desativa as acima de N (se livres).
 * Body: { quantidade: number }
 */
export async function definirQuantidadeMesas(quantidadeRaw) {
  const quantidade = Number(quantidadeRaw);
  if (!Number.isSafeInteger(quantidade) || quantidade < 0 || quantidade > 200) {
    throw erroHttp(400, 'quantidade inválida (0–200)');
  }

  await prisma.$transaction(async (tx) => {
    for (let numero = 1; numero <= quantidade; numero += 1) {
      const existe = await tx.mesa.findUnique({ where: { numero } });
      if (!existe) {
        await tx.mesa.create({
          data: { numero, nome: null, ordem: numero, status: true },
        });
      } else if (!existe.status) {
        await tx.mesa.update({
          where: { id: existe.id },
          data: { status: true, ordem: existe.ordem || numero },
        });
      }
    }

    const extras = await tx.mesa.findMany({
      where: { numero: { gt: quantidade }, status: true },
      orderBy: { numero: 'asc' },
    });
    for (const mesa of extras) {
      const vendas = await tx.venda.findMany({
        where: { mesaId: mesa.id, status: 'ABERTA' },
        include: {
          pedidos: { include: { itens: { select: { cancelado: true } } } },
        },
      });
      if (vendas.some((v) => vendaTemProduto(v))) {
        throw erroHttp(
          400,
          `Mesa ${mesa.numero} está ocupada — liberte antes de reduzir a quantidade`,
        );
      }
      for (const v of vendas) {
        if (!vendaTemProduto(v)) {
          await tx.venda.update({
            where: { id: v.id },
            data: {
              status: 'CANCELADA',
              canceladoEm: new Date(),
              canceladoMotivo: 'Sem itens — mesa liberada (não há rascunho)',
            },
          });
        }
      }
      await tx.mesa.update({
        where: { id: mesa.id },
        data: { status: false },
      });
    }
  });

  return listarMesas({ todas: false });
}
