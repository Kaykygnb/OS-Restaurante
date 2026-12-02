/**
 * Serviço de produtos — cardápio Gerently.
 *
 * Regras:
 * - Nome do produto com pelo menos 3 caracteres (> 2).
 * - Sempre pertence a uma categoria existente.
 * - Tipo: ITEM | COMBO.
 * - Criação exige ao menos 1 tamanho (preço vive no tamanho).
 * - Código PDV do tamanho é gerado pelo sistema.
 */

import { prisma } from '../db.js';
import { criarTamanhosDoProduto, includeTamanhos } from './tamanhos.js';

const TIPOS = new Set(['ITEM', 'COMBO']);

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

function validarNomeProduto(nome) {
  const nomeLimpo = String(nome ?? '').trim();
  if (nomeLimpo.length < 2) {
    throw erroHttp(400, 'Nome do produto deve ter pelo menos 2 caracteres');
  }
  return nomeLimpo;
}

function validarTipo(tipo) {
  if (tipo === undefined || tipo === null || tipo === '') return 'ITEM';
  const t = String(tipo).toUpperCase();
  if (!TIPOS.has(t)) {
    throw erroHttp(400, 'Tipo inválido. Use ITEM ou COMBO');
  }
  return t;
}

async function garantirCategoria(categoriaId) {
  const id = Number(categoriaId);
  if (!Number.isFinite(id)) {
    throw erroHttp(400, 'categoriaId inválido');
  }

  const categoria = await prisma.categoria.findUnique({ where: { id } });
  if (!categoria || /\.__del\.\d+$/.test(categoria.nome)) {
    throw erroHttp(404, 'Categoria não encontrada');
  }

  return categoria;
}

/** Lista produtos. Filtros: todas=true inclui inativos; categoriaId filtra. */
export async function listarProdutos({ todas = false, categoriaId } = {}) {
  const where = {};
  if (!todas) where.status = true;
  if (categoriaId != null) {
    const id = Number(categoriaId);
    if (!Number.isFinite(id)) throw erroHttp(400, 'categoriaId inválido');
    where.categoriaId = id;
  }

  return prisma.produto.findMany({
    where,
    orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    include: includeTamanhos(todas),
  });
}

export async function buscarProdutoPorId(id, { todasTamanhos = true } = {}) {
  return prisma.produto.findUnique({
    where: { id },
    include: includeTamanhos(todasTamanhos),
  });
}

/**
 * Cria produto + tamanhos em transação.
 * Body: { nome, descricao?, imageUrl?, tipo?, exigePreparo?, categoriaId, tamanhos: [...] }
 */
export async function criarProduto(body = {}) {
  const nome = validarNomeProduto(body.nome);
  const tipo = validarTipo(body.tipo);
  const categoria = await garantirCategoria(body.categoriaId);

  const descricao =
    body.descricao === undefined || body.descricao === null
      ? null
      : String(body.descricao).trim() || null;
  const imageUrl =
    body.imageUrl === undefined || body.imageUrl === null
      ? null
      : String(body.imageUrl).trim() || null;
  const exigePreparo =
    body.exigePreparo === undefined ? true : Boolean(body.exigePreparo);

  if (!Array.isArray(body.tamanhos) || body.tamanhos.length === 0) {
    throw erroHttp(400, 'Informe ao menos 1 tamanho');
  }

  return prisma.$transaction(async (tx) => {
    const produto = await tx.produto.create({
      data: {
        nome,
        descricao,
        imageUrl,
        tipo,
        exigePreparo,
        status: true,
        categoriaId: categoria.id,
      },
    });

    await criarTamanhosDoProduto(tx, produto.id, body.tamanhos);

    return tx.produto.findUniqueOrThrow({
      where: { id: produto.id },
      include: includeTamanhos(true),
    });
  });
}

/** Atualização parcial do produto (não mexe nos tamanhos). */
export async function atualizarProduto(id, body = {}) {
  const atual = await prisma.produto.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Produto não encontrado');

  const data = {};

  if (body.nome !== undefined) {
    data.nome = validarNomeProduto(body.nome);
  }
  if (body.descricao !== undefined) {
    data.descricao =
      body.descricao === null ? null : String(body.descricao).trim() || null;
  }
  if (body.imageUrl !== undefined) {
    data.imageUrl =
      body.imageUrl === null ? null : String(body.imageUrl).trim() || null;
  }
  if (body.status !== undefined) {
    data.status = Boolean(body.status);
  }
  if (body.tipo !== undefined) {
    data.tipo = validarTipo(body.tipo);
  }
  if (body.exigePreparo !== undefined) {
    data.exigePreparo = Boolean(body.exigePreparo);
  }
  if (body.categoriaId !== undefined) {
    const categoria = await garantirCategoria(body.categoriaId);
    data.categoriaId = categoria.id;
  }

  return prisma.produto.update({
    where: { id },
    data,
    include: includeTamanhos(true),
  });
}

/** Soft-delete: status = false (tamanhos permanecem). */
export async function desativarProduto(id) {
  const atual = await prisma.produto.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Produto não encontrado');

  return prisma.produto.update({
    where: { id },
    data: { status: false },
    include: includeTamanhos(true),
  });
}
