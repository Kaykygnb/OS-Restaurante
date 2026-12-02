/**
 * Grupos de adicionais / complementos.
 *
 * - `tipo`: ADICIONAL | COMPLEMENTO
 * - N categorias + exclusões de produto
 * - minEscolhas / maxEscolhas no grupo
 */

import { prisma } from '../db.js';

const TIPOS = new Set(['ADICIONAL', 'COMPLEMENTO']);

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

function validarNome(nome) {
  const nomeLimpo = String(nome ?? '').trim();
  if (nomeLimpo.length < 2) {
    throw erroHttp(400, 'Nome do grupo deve ter pelo menos 2 caracteres');
  }
  return nomeLimpo;
}

function validarTipo(tipo) {
  const t = String(tipo ?? '').toUpperCase();
  if (!TIPOS.has(t)) {
    throw erroHttp(400, 'tipo inválido. Use ADICIONAL ou COMPLEMENTO');
  }
  return t;
}

function validarLimites(minEscolhas, maxEscolhas) {
  const min = Number(minEscolhas);
  const max = Number(maxEscolhas);
  if (!Number.isSafeInteger(min) || min < 0) {
    throw erroHttp(400, 'minEscolhas inválido (inteiro >= 0)');
  }
  if (!Number.isSafeInteger(max) || max < 1) {
    throw erroHttp(400, 'maxEscolhas inválido (inteiro >= 1)');
  }
  if (min > max) {
    throw erroHttp(400, 'minEscolhas não pode ser maior que maxEscolhas');
  }
  return { minEscolhas: min, maxEscolhas: max };
}

function includeGrupo({ todasExtras = true } = {}) {
  return {
    categorias: {
      select: { categoriaId: true },
      orderBy: { categoriaId: 'asc' },
    },
    exclusoes: {
      select: { produtoId: true },
      orderBy: { produtoId: 'asc' },
    },
    extras: {
      where: todasExtras ? {} : { status: true },
      orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
      include: {
        tamanhos: {
          where: todasExtras ? {} : { status: true },
          orderBy: { id: 'asc' },
        },
      },
    },
  };
}

/** Formato estável pra API/front (ids planos). */
export function serializarGrupo(grupo) {
  if (!grupo) return null;
  return {
    id: grupo.id,
    nome: grupo.nome,
    tipo: grupo.tipo,
    ordem: grupo.ordem,
    status: grupo.status,
    minEscolhas: grupo.minEscolhas,
    maxEscolhas: grupo.maxEscolhas,
    createdAt: grupo.createdAt,
    updatedAt: grupo.updatedAt,
    categoriaIds: (grupo.categorias ?? []).map((c) => c.categoriaId),
    exclusoesProdutoIds: (grupo.exclusoes ?? []).map((e) => e.produtoId),
    extras: (grupo.extras ?? []).map((extra) => ({
      id: extra.id,
      nome: extra.nome,
      descricao: extra.descricao,
      imageUrl: extra.imageUrl ?? null,
      status: extra.status,
      ordem: extra.ordem,
      minEscolhas: extra.minEscolhas,
      maxEscolhas: extra.maxEscolhas,
      grupoExtraId: extra.grupoExtraId,
      createdAt: extra.createdAt,
      updatedAt: extra.updatedAt,
      tamanhos: extra.tamanhos ?? [],
    })),
  };
}

async function validarCategorias(categoriaIds) {
  if (!Array.isArray(categoriaIds) || categoriaIds.length === 0) {
    throw erroHttp(400, 'Informe ao menos 1 categoria (categoriaIds)');
  }

  const ids = [...new Set(categoriaIds.map(Number))];
  if (ids.some((id) => !Number.isFinite(id))) {
    throw erroHttp(400, 'categoriaIds inválidos');
  }

  const encontradas = await prisma.categoria.findMany({
    where: { id: { in: ids } },
    select: { id: true, nome: true },
  });
  const validas = encontradas.filter((c) => !/\.__del\.\d+$/.test(c.nome));
  if (validas.length !== ids.length) {
    throw erroHttp(404, 'Uma ou mais categorias não foram encontradas');
  }
  return ids;
}

async function validarExclusoes(exclusoesProdutoIds, categoriaIds) {
  if (exclusoesProdutoIds === undefined || exclusoesProdutoIds === null) {
    return [];
  }
  if (!Array.isArray(exclusoesProdutoIds)) {
    throw erroHttp(400, 'exclusoesProdutoIds deve ser um array');
  }
  if (exclusoesProdutoIds.length === 0) return [];

  const ids = [...new Set(exclusoesProdutoIds.map(Number))];
  if (ids.some((id) => !Number.isFinite(id))) {
    throw erroHttp(400, 'exclusoesProdutoIds inválidos');
  }

  const produtos = await prisma.produto.findMany({
    where: { id: { in: ids } },
    select: { id: true, categoriaId: true },
  });
  if (produtos.length !== ids.length) {
    throw erroHttp(404, 'Um ou mais produtos de exclusão não foram encontrados');
  }

  const setCats = new Set(categoriaIds);
  const fora = produtos.filter((p) => !setCats.has(p.categoriaId));
  if (fora.length) {
    throw erroHttp(
      400,
      'Produtos excluídos precisam pertencer às categorias do grupo',
    );
  }
  return ids;
}

async function sincronizarCategorias(tx, grupoExtraId, categoriaIds) {
  await tx.grupoExtraCategoria.deleteMany({ where: { grupoExtraId } });
  if (categoriaIds.length) {
    await tx.grupoExtraCategoria.createMany({
      data: categoriaIds.map((categoriaId) => ({ grupoExtraId, categoriaId })),
    });
  }
}

async function sincronizarExclusoes(tx, grupoExtraId, produtoIds) {
  await tx.grupoExtraExclusao.deleteMany({ where: { grupoExtraId } });
  if (produtoIds.length) {
    await tx.grupoExtraExclusao.createMany({
      data: produtoIds.map((produtoId) => ({ grupoExtraId, produtoId })),
    });
  }
}

export async function listarGruposExtras({
  tipo,
  todas = false,
  categoriaId,
} = {}) {
  const where = {};
  if (!todas) where.status = true;
  if (tipo !== undefined && tipo !== null && tipo !== '') {
    where.tipo = validarTipo(tipo);
  }
  if (categoriaId != null) {
    const id = Number(categoriaId);
    if (!Number.isFinite(id)) throw erroHttp(400, 'categoriaId inválido');
    where.categorias = { some: { categoriaId: id } };
  }

  const grupos = await prisma.grupoExtra.findMany({
    where,
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
    include: includeGrupo({ todasExtras: todas }),
  });

  return grupos.map(serializarGrupo);
}

export async function buscarGrupoExtraPorId(id) {
  const grupo = await prisma.grupoExtra.findUnique({
    where: { id },
    include: includeGrupo({ todasExtras: true }),
  });
  return serializarGrupo(grupo);
}

export async function criarGrupoExtra(body = {}) {
  const nome = validarNome(body.nome);
  const tipo = validarTipo(body.tipo);
  const categoriaIds = await validarCategorias(body.categoriaIds);
  const exclusoesProdutoIds = await validarExclusoes(
    body.exclusoesProdutoIds,
    categoriaIds,
  );

  const min = body.minEscolhas === undefined ? 0 : body.minEscolhas;
  const max = body.maxEscolhas === undefined ? 1 : body.maxEscolhas;
  const limites = validarLimites(min, max);

  const ultima = await prisma.grupoExtra.findFirst({
    where: { tipo, status: true },
    orderBy: { ordem: 'desc' },
    select: { ordem: true },
  });

  const criado = await prisma.$transaction(async (tx) => {
    const grupo = await tx.grupoExtra.create({
      data: {
        nome,
        tipo,
        status: true,
        ordem: body.ordem ?? (ultima?.ordem ?? 0) + 1,
        minEscolhas: limites.minEscolhas,
        maxEscolhas: limites.maxEscolhas,
      },
    });
    await sincronizarCategorias(tx, grupo.id, categoriaIds);
    await sincronizarExclusoes(tx, grupo.id, exclusoesProdutoIds);
    return tx.grupoExtra.findUniqueOrThrow({
      where: { id: grupo.id },
      include: includeGrupo({ todasExtras: true }),
    });
  });

  return serializarGrupo(criado);
}

export async function atualizarGrupoExtra(id, body = {}) {
  const atual = await prisma.grupoExtra.findUnique({
    where: { id },
    include: {
      categorias: { select: { categoriaId: true } },
    },
  });
  if (!atual) throw erroHttp(404, 'Grupo não encontrado');

  const data = {};
  if (body.nome !== undefined) data.nome = validarNome(body.nome);
  if (body.tipo !== undefined) data.tipo = validarTipo(body.tipo);
  if (body.status !== undefined) data.status = Boolean(body.status);
  if (body.ordem !== undefined) {
    const ordem = Number(body.ordem);
    if (!Number.isSafeInteger(ordem)) throw erroHttp(400, 'ordem inválida');
    data.ordem = ordem;
  }

  const temMin = body.minEscolhas !== undefined;
  const temMax = body.maxEscolhas !== undefined;
  if (temMin || temMax) {
    const limites = validarLimites(
      temMin ? body.minEscolhas : atual.minEscolhas,
      temMax ? body.maxEscolhas : atual.maxEscolhas,
    );
    data.minEscolhas = limites.minEscolhas;
    data.maxEscolhas = limites.maxEscolhas;
  }

  let categoriaIds = atual.categorias.map((c) => c.categoriaId);
  let syncCats = false;
  if (body.categoriaIds !== undefined) {
    categoriaIds = await validarCategorias(body.categoriaIds);
    syncCats = true;
  }

  let exclusoesProdutoIds = null;
  let syncExc = false;
  if (body.exclusoesProdutoIds !== undefined) {
    exclusoesProdutoIds = await validarExclusoes(
      body.exclusoesProdutoIds,
      categoriaIds,
    );
    syncExc = true;
  } else if (syncCats) {
    // Ao mudar categorias, revalida exclusões existentes
    const atuais = await prisma.grupoExtraExclusao.findMany({
      where: { grupoExtraId: id },
      select: { produtoId: true },
    });
    exclusoesProdutoIds = await validarExclusoes(
      atuais.map((e) => e.produtoId),
      categoriaIds,
    );
    syncExc = true;
  }

  const atualizado = await prisma.$transaction(async (tx) => {
    await tx.grupoExtra.update({ where: { id }, data });
    if (syncCats) await sincronizarCategorias(tx, id, categoriaIds);
    if (syncExc) await sincronizarExclusoes(tx, id, exclusoesProdutoIds);
    return tx.grupoExtra.findUniqueOrThrow({
      where: { id },
      include: includeGrupo({ todasExtras: true }),
    });
  });

  return serializarGrupo(atualizado);
}

/** Soft-delete do grupo (status=false). Itens permanecem. */
export async function desativarGrupoExtra(id) {
  const atual = await prisma.grupoExtra.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Grupo não encontrado');

  const atualizado = await prisma.grupoExtra.update({
    where: { id },
    data: { status: false },
    include: includeGrupo({ todasExtras: true }),
  });
  return serializarGrupo(atualizado);
}
