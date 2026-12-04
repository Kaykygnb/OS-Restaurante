/**
 * Serviço de tamanhos (variantes de preço) do produto.
 *
 * - `codigo` PDV é gerado pelo sistema (sequencial numérico em string).
 * - `codigoBarras` é opcional.
 * - Produto deve manter ao menos 1 tamanho ativo.
 */

import { prisma } from '../db.js';
import { gerarProximoCodigo, resolverCodigo } from '../util/codigo-pdv.js';

export { gerarProximoCodigo };

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Include padrão de tamanhos (ativos ou todos). */
export function includeTamanhos(todas = false) {
  return {
    tamanhos: {
      where: todas ? {} : { status: true },
      orderBy: [{ id: 'asc' }],
    },
  };
}

function validarNomeTamanho(nome) {
  const nomeLimpo = String(nome ?? '').trim();
  if (nomeLimpo.length < 1) {
    throw erroHttp(400, 'Informe o nome do tamanho');
  }
  return nomeLimpo;
}

function validarPreco(precoCentavos) {
  const n = Number(precoCentavos);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw erroHttp(400, 'precoCentavos inválido (use inteiro >= 0)');
  }
  return n;
}

function normalizarCodigoBarras(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  const s = String(valor).trim();
  return s || null;
}

function normalizarCustoMedio(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw erroHttp(400, 'custoMedioCentavos inválido (use inteiro >= 0 ou omita)');
  }
  return n;
}

/**
 * Cria vários tamanhos dentro de uma transação já aberta.
 * Usado na criação do produto.
 * Body de cada item: { nome, precoCentavos, codigo?, codigoBarras?, custoMedioCentavos? }
 */
export async function criarTamanhosDoProduto(tx, produtoId, tamanhos) {
  const nomes = new Set();
  const criados = [];

  for (const item of tamanhos) {
    const nome = validarNomeTamanho(item?.nome);
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (nomes.has(chave)) {
      throw erroHttp(400, 'Os tamanhos devem ter nomes diferentes');
    }
    nomes.add(chave);

    const precoCentavos = validarPreco(item?.precoCentavos);
    const codigoBarras = normalizarCodigoBarras(item?.codigoBarras);
    const custoMedioCentavos = normalizarCustoMedio(item?.custoMedioCentavos);
    const codigo = await resolverCodigo(tx, item?.codigo);

    const tamanho = await tx.tamanho.create({
      data: {
        nome,
        precoCentavos,
        custoMedioCentavos,
        codigo,
        codigoBarras,
        status: true,
        produtoId,
      },
    });
    criados.push(tamanho);
  }

  return criados;
}

export async function listarTamanhosDoProduto(produtoId, { todas = false } = {}) {
  await garantirProduto(produtoId);

  return prisma.tamanho.findMany({
    where: {
      produtoId,
      ...(todas ? {} : { status: true }),
    },
    orderBy: { id: 'asc' },
  });
}

async function garantirProduto(produtoId) {
  const produto = await prisma.produto.findUnique({ where: { id: produtoId } });
  if (!produto) throw erroHttp(404, 'Produto não encontrado');
  return produto;
}

export async function criarTamanho(produtoId, body = {}) {
  await garantirProduto(produtoId);

  const nome = validarNomeTamanho(body.nome);
  const precoCentavos = validarPreco(body.precoCentavos);
  const codigoBarras = normalizarCodigoBarras(body.codigoBarras);
  const custoMedioCentavos = normalizarCustoMedio(body.custoMedioCentavos);

  const conflito = await prisma.tamanho.findFirst({
    where: { produtoId, nome },
  });
  if (conflito?.status) {
    throw erroHttp(409, 'Já existe um tamanho ativo com esse nome neste produto');
  }
  if (conflito && !conflito.status) {
    // Reativa e atualiza preço/código de barras; mantém o codigo PDV antigo
    return prisma.tamanho.update({
      where: { id: conflito.id },
      data: {
        status: true,
        precoCentavos,
        codigoBarras,
        custoMedioCentavos,
      },
    });
  }

  const codigo = await resolverCodigo(prisma, body.codigo);
  return prisma.tamanho.create({
    data: {
      nome,
      precoCentavos,
      custoMedioCentavos,
      codigo,
      codigoBarras,
      status: true,
      produtoId,
    },
  });
}

export async function atualizarTamanho(produtoId, tamanhoId, body = {}) {
  const tamanho = await prisma.tamanho.findFirst({
    where: { id: tamanhoId, produtoId },
  });
  if (!tamanho) throw erroHttp(404, 'Tamanho não encontrado');

  const data = {};

  if (body.nome !== undefined) {
    const nome = validarNomeTamanho(body.nome);
    const conflito = await prisma.tamanho.findFirst({
      where: {
        produtoId,
        nome,
        id: { not: tamanhoId },
        status: true,
      },
    });
    if (conflito) {
      throw erroHttp(409, 'Já existe outro tamanho com esse nome neste produto');
    }
    data.nome = nome;
  }

  if (body.precoCentavos !== undefined) {
    data.precoCentavos = validarPreco(body.precoCentavos);
  }

  if (body.codigoBarras !== undefined) {
    data.codigoBarras = normalizarCodigoBarras(body.codigoBarras);
  }

  if (body.custoMedioCentavos !== undefined) {
    data.custoMedioCentavos = normalizarCustoMedio(body.custoMedioCentavos);
  }

  if (body.status !== undefined) {
    const novoStatus = Boolean(body.status);
    if (!novoStatus) {
      await garantirPeloMenosUmAtivo(produtoId, tamanhoId);
    }
    data.status = novoStatus;
  }

  return prisma.tamanho.update({
    where: { id: tamanhoId },
    data,
  });
}

/** Soft-delete: não permite zerar tamanhos ativos do produto. */
export async function desativarTamanho(produtoId, tamanhoId) {
  const tamanho = await prisma.tamanho.findFirst({
    where: { id: tamanhoId, produtoId },
  });
  if (!tamanho) throw erroHttp(404, 'Tamanho não encontrado');

  await garantirPeloMenosUmAtivo(produtoId, tamanhoId);

  return prisma.tamanho.update({
    where: { id: tamanhoId },
    data: { status: false },
  });
}

async function garantirPeloMenosUmAtivo(produtoId, excetoId) {
  const ativos = await prisma.tamanho.count({
    where: {
      produtoId,
      status: true,
      id: { not: excetoId },
    },
  });
  if (ativos < 1) {
    throw erroHttp(400, 'O produto precisa manter ao menos 1 tamanho ativo');
  }
}
