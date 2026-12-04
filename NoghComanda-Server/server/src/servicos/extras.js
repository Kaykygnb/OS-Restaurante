/**
 * Itens de grupo (adicional / complemento) + tamanhos com preço.
 * precoCentavos pode ser 0 (grátis).
 *
 * Pause vs exclusão:
 * - Pausar → status=false, nome intacto
 * - Excluir → status=false + nome `Original.__del.{id}` (some da UI)
 */

import { prisma } from '../db.js';
import { resolverCodigo } from '../util/codigo-pdv.js';
import { serializarGrupo } from './grupos-extras.js';

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

function nomeFoiRemovido(nome) {
  return /\.__del\.\d+$/.test(String(nome ?? ''));
}

function validarNome(nome) {
  const nomeLimpo = String(nome ?? '').trim();
  if (nomeLimpo.length < 2) {
    throw erroHttp(400, 'Nome deve ter pelo menos 2 caracteres');
  }
  return nomeLimpo;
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

function validarPreco(precoCentavos) {
  const n = Number(precoCentavos);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw erroHttp(400, 'precoCentavos inválido (inteiro >= 0; 0 = grátis)');
  }
  return n;
}

function normalizarCodigoBarras(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  return String(valor).trim() || null;
}

function normalizarCustoMedio(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw erroHttp(400, 'custoMedioCentavos inválido');
  }
  return n;
}

function includeExtra(todasTamanhos = true) {
  return {
    tamanhos: {
      where: todasTamanhos ? {} : { status: true },
      orderBy: { id: 'asc' },
    },
  };
}

function normalizarImageUrl(valor) {
  if (valor === undefined) return undefined;
  if (valor === null || valor === '') return null;
  const s = String(valor).trim();
  return s || null;
}

export function serializarExtra(extra) {
  if (!extra) return null;
  return {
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
  };
}

async function garantirGrupo(grupoExtraId) {
  const id = Number(grupoExtraId);
  if (!Number.isFinite(id)) throw erroHttp(400, 'grupoExtraId inválido');
  const grupo = await prisma.grupoExtra.findUnique({ where: { id } });
  if (!grupo) throw erroHttp(404, 'Grupo não encontrado');
  return grupo;
}

async function criarTamanhosDoExtra(tx, extraId, tamanhos) {
  const nomes = new Set();
  const criados = [];

  for (const item of tamanhos) {
    const nome = String(item?.nome ?? '').trim() || 'Único';
    if (nome.length < 1) throw erroHttp(400, 'Informe o nome do tamanho');
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (nomes.has(chave)) {
      throw erroHttp(400, 'Os tamanhos devem ter nomes diferentes');
    }
    nomes.add(chave);

    const tamanho = await tx.tamanhoExtra.create({
      data: {
        nome,
        precoCentavos: validarPreco(item?.precoCentavos),
        custoMedioCentavos: normalizarCustoMedio(item?.custoMedioCentavos),
        codigo: await resolverCodigo(tx, item?.codigo),
        codigoBarras: normalizarCodigoBarras(item?.codigoBarras),
        status: true,
        extraId,
      },
    });
    criados.push(tamanho);
  }

  return criados;
}

export async function listarExtras({ grupoExtraId, todas = false } = {}) {
  const where = {};
  if (!todas) where.status = true;
  if (grupoExtraId != null) {
    where.grupoExtraId = Number(grupoExtraId);
    if (!Number.isFinite(where.grupoExtraId)) {
      throw erroHttp(400, 'grupoExtraId inválido');
    }
  }

  const lista = await prisma.extra.findMany({
    where,
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
    include: includeExtra(todas),
  });
  return lista.filter((e) => !nomeFoiRemovido(e.nome)).map(serializarExtra);
}

export async function buscarExtraPorId(id) {
  const extra = await prisma.extra.findUnique({
    where: { id },
    include: includeExtra(true),
  });
  return serializarExtra(extra);
}

/**
 * Cria extra + tamanhos.
 * Body: { grupoExtraId, nome, descricao?, imageUrl?, minEscolhas?, maxEscolhas?, ordem?, tamanhos: [...] }
 * `imageUrl` = caminho de `/api/uploads` (ex.: `/uploads/uuid.webp`). Sem foto no tamanho.
 */
export async function criarExtra(body = {}) {
  const grupo = await garantirGrupo(body.grupoExtraId);
  const nome = validarNome(body.nome);
  const descricao =
    body.descricao === undefined || body.descricao === null
      ? null
      : String(body.descricao).trim() || null;
  const imageUrl =
    body.imageUrl === undefined ? null : normalizarImageUrl(body.imageUrl);

  const limites = validarLimites(
    body.minEscolhas === undefined ? 0 : body.minEscolhas,
    body.maxEscolhas === undefined ? 1 : body.maxEscolhas,
  );

  if (!Array.isArray(body.tamanhos) || body.tamanhos.length === 0) {
    throw erroHttp(400, 'Informe ao menos 1 tamanho');
  }

  const ultima = await prisma.extra.findFirst({
    where: { grupoExtraId: grupo.id, status: true },
    orderBy: { ordem: 'desc' },
    select: { ordem: true },
  });

  const criado = await prisma.$transaction(async (tx) => {
    const extra = await tx.extra.create({
      data: {
        nome,
        descricao,
        imageUrl,
        status: true,
        ordem: body.ordem ?? (ultima?.ordem ?? 0) + 1,
        minEscolhas: limites.minEscolhas,
        maxEscolhas: limites.maxEscolhas,
        grupoExtraId: grupo.id,
      },
    });
    await criarTamanhosDoExtra(tx, extra.id, body.tamanhos);
    return tx.extra.findUniqueOrThrow({
      where: { id: extra.id },
      include: includeExtra(true),
    });
  });

  return serializarExtra(criado);
}

export async function atualizarExtra(id, body = {}) {
  const atual = await prisma.extra.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Extra não encontrado');

  const data = {};
  if (body.nome !== undefined) data.nome = validarNome(body.nome);
  if (body.descricao !== undefined) {
    data.descricao =
      body.descricao === null ? null : String(body.descricao).trim() || null;
  }
  if (body.imageUrl !== undefined) {
    data.imageUrl = normalizarImageUrl(body.imageUrl);
  }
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

  if (body.grupoExtraId !== undefined) {
    const grupo = await garantirGrupo(body.grupoExtraId);
    data.grupoExtraId = grupo.id;
  }

  const atualizado = await prisma.extra.update({
    where: { id },
    data,
    include: includeExtra(true),
  });
  return serializarExtra(atualizado);
}

/**
 * Soft-delete (excluir): status=false + rename `.__del.{id}`.
 * Diferente de pausar — some da listagem e libera códigos dos tamanhos.
 */
export async function desativarExtra(id) {
  const atual = await prisma.extra.findUnique({
    where: { id },
    include: { tamanhos: true },
  });
  if (!atual) throw erroHttp(404, 'Extra não encontrado');
  if (nomeFoiRemovido(atual.nome)) {
    return serializarExtra(
      await prisma.extra.findUniqueOrThrow({
        where: { id },
        include: includeExtra(true),
      }),
    );
  }

  const atualizado = await prisma.$transaction(async (tx) => {
    for (const tam of atual.tamanhos) {
      if (/\.__del\.\d+$/.test(tam.codigo)) continue;
      await tx.tamanhoExtra.update({
        where: { id: tam.id },
        data: {
          status: false,
          codigo: `${tam.codigo}.__del.${tam.id}`.slice(0, 80),
        },
      });
    }

    return tx.extra.update({
      where: { id },
      data: {
        status: false,
        nome: `${atual.nome}.__del.${id}`,
      },
      include: includeExtra(true),
    });
  });

  return serializarExtra(atualizado);
}

// ─── Tamanhos do extra ───────────────────────────────────────────

export async function criarTamanhoExtra(extraId, body = {}) {
  const extra = await prisma.extra.findUnique({ where: { id: extraId } });
  if (!extra) throw erroHttp(404, 'Extra não encontrado');

  const nome = String(body.nome ?? '').trim() || 'Único';
  const conflito = await prisma.tamanhoExtra.findFirst({
    where: { extraId, nome },
  });
  if (conflito?.status) {
    throw erroHttp(409, 'Já existe um tamanho ativo com esse nome neste item');
  }
  if (conflito && !conflito.status) {
    return prisma.tamanhoExtra.update({
      where: { id: conflito.id },
      data: {
        status: true,
        precoCentavos: validarPreco(body.precoCentavos),
        codigoBarras: normalizarCodigoBarras(body.codigoBarras),
        custoMedioCentavos: normalizarCustoMedio(body.custoMedioCentavos),
      },
    });
  }

  return prisma.tamanhoExtra.create({
    data: {
      nome,
      precoCentavos: validarPreco(body.precoCentavos),
      custoMedioCentavos: normalizarCustoMedio(body.custoMedioCentavos),
      codigo: await resolverCodigo(prisma, body.codigo),
      codigoBarras: normalizarCodigoBarras(body.codigoBarras),
      status: true,
      extraId,
    },
  });
}

export async function atualizarTamanhoExtra(extraId, tamanhoId, body = {}) {
  const tamanho = await prisma.tamanhoExtra.findFirst({
    where: { id: tamanhoId, extraId },
  });
  if (!tamanho) throw erroHttp(404, 'Tamanho não encontrado');

  const data = {};
  if (body.nome !== undefined) {
    const nome = String(body.nome).trim();
    if (!nome) throw erroHttp(400, 'Informe o nome do tamanho');
    const conflito = await prisma.tamanhoExtra.findFirst({
      where: { extraId, nome, id: { not: tamanhoId }, status: true },
    });
    if (conflito) {
      throw erroHttp(409, 'Já existe outro tamanho com esse nome neste item');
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
    const novo = Boolean(body.status);
    if (!novo) await garantirPeloMenosUmTamanhoAtivo(extraId, tamanhoId);
    data.status = novo;
  }

  return prisma.tamanhoExtra.update({ where: { id: tamanhoId }, data });
}

export async function desativarTamanhoExtra(extraId, tamanhoId) {
  const tamanho = await prisma.tamanhoExtra.findFirst({
    where: { id: tamanhoId, extraId },
  });
  if (!tamanho) throw erroHttp(404, 'Tamanho não encontrado');

  await garantirPeloMenosUmTamanhoAtivo(extraId, tamanhoId);

  return prisma.tamanhoExtra.update({
    where: { id: tamanhoId },
    data: { status: false },
  });
}

async function garantirPeloMenosUmTamanhoAtivo(extraId, excetoId) {
  const ativos = await prisma.tamanhoExtra.count({
    where: { extraId, status: true, id: { not: excetoId } },
  });
  if (ativos < 1) {
    throw erroHttp(400, 'O item precisa manter ao menos 1 tamanho ativo');
  }
}

/** Atalho: devolve o grupo serializado após mutação de extras (útil no front). */
export async function buscarGrupoDoExtra(extraId) {
  const extra = await prisma.extra.findUnique({
    where: { id: extraId },
    select: { grupoExtraId: true },
  });
  if (!extra) throw erroHttp(404, 'Extra não encontrado');

  const grupo = await prisma.grupoExtra.findUnique({
    where: { id: extra.grupoExtraId },
    include: {
      categorias: { select: { categoriaId: true } },
      exclusoes: { select: { produtoId: true } },
      extras: {
        orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
        include: { tamanhos: { orderBy: { id: 'asc' } } },
      },
    },
  });
  return serializarGrupo(grupo);
}
