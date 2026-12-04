/**
 * Serviço de produtos — cardápio Gerently.
 *
 * Regras:
 * - Nome do produto com pelo menos 2 caracteres.
 * - Sempre pertence a uma categoria existente.
 * - Tipo: ITEM | COMBO.
 * - Criação exige ao menos 1 tamanho (preço vive no tamanho).
 * - COMBO: composição de tamanhos de ITEMs; preço do combo é manual
 *   (soma dos componentes é só sugestão na UI).
 *
 * Pause vs exclusão (igual categorias):
 * - Pausar → status=false, nome intacto (ainda aparece no cardápio admin).
 * - Excluir → status=false + nome `Original.__del.{id}` (some da UI).
 */

import { prisma } from '../db.js';
import { criarTamanhosDoProduto, includeTamanhos } from './tamanhos.js';

const TIPOS = new Set(['ITEM', 'COMBO']);

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Soft-delete: nome termina em `.__del.{id}`. */
function nomeFoiRemovido(nome) {
  return /\.__del\.\d+$/.test(String(nome ?? ''));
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

function soDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

function textoOuNull(valor, max) {
  if (valor === null || valor === '') return null;
  const t = String(valor).trim();
  if (!t) return null;
  return max ? t.slice(0, max) : t;
}

/** Normaliza campos fiscais do produto (null = herda padrão da loja). */
function normalizarFiscalProduto(body, { parcial = false } = {}) {
  const data = {};

  const setDigitos = (campo, valor, lenExato, label) => {
    if (valor === undefined) {
      if (!parcial) data[campo] = null;
      return;
    }
    if (valor === null || valor === '') {
      data[campo] = null;
      return;
    }
    const d = soDigitos(valor);
    if (lenExato && d.length !== lenExato) {
      throw erroHttp(400, `${label} deve ter ${lenExato} dígitos`);
    }
    data[campo] = d || null;
  };

  if (body.ncm !== undefined || !parcial) {
    setDigitos('ncm', body.ncm, 8, 'NCM');
  }
  if (body.cest !== undefined || !parcial) {
    if (body.cest !== undefined) {
      if (body.cest === null || body.cest === '') data.cest = null;
      else {
        const d = soDigitos(body.cest);
        if (d && d.length !== 7) throw erroHttp(400, 'CEST deve ter 7 dígitos');
        data.cest = d || null;
      }
    } else if (!parcial) data.cest = null;
  }
  if (body.cfop !== undefined || !parcial) {
    setDigitos('cfop', body.cfop, 4, 'CFOP');
  }
  if (body.csosn !== undefined || !parcial) {
    if (body.csosn !== undefined) {
      if (body.csosn === null || body.csosn === '') data.csosn = null;
      else {
        const d = soDigitos(body.csosn);
        if (d && ![3, 4].includes(d.length)) {
          throw erroHttp(400, 'CSOSN deve ter 3 ou 4 dígitos');
        }
        data.csosn = d || null;
      }
    } else if (!parcial) data.csosn = null;
  }
  if (body.origem !== undefined || !parcial) {
    if (body.origem !== undefined) {
      if (body.origem === null || body.origem === '') data.origem = null;
      else {
        const d = soDigitos(body.origem).slice(0, 1);
        if (d && !/^[0-8]$/.test(d)) {
          throw erroHttp(400, 'Origem inválida (0–8)');
        }
        data.origem = d || null;
      }
    } else if (!parcial) data.origem = null;
  }
  if (body.unidade !== undefined || !parcial) {
    if (body.unidade !== undefined) {
      data.unidade = textoOuNull(
        body.unidade === null
          ? null
          : String(body.unidade).toUpperCase(),
        6,
      );
    } else if (!parcial) data.unidade = null;
  }
  if (body.pisCofinsCst !== undefined || !parcial) {
    if (body.pisCofinsCst !== undefined) {
      if (body.pisCofinsCst === null || body.pisCofinsCst === '') {
        data.pisCofinsCst = null;
      } else {
        const d = soDigitos(body.pisCofinsCst).padStart(2, '0').slice(0, 2);
        if (!/^\d{2}$/.test(d)) throw erroHttp(400, 'CST PIS/COFINS inválido');
        data.pisCofinsCst = d;
      }
    } else if (!parcial) data.pisCofinsCst = null;
  }

  return data;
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

const includeComboItens = {
  comboItens: {
    orderBy: [{ id: 'asc' }],
    include: {
      tamanho: true,
      itemProduto: { select: { id: true, nome: true, tipo: true, status: true } },
    },
  },
};

function includeProduto(todasTamanhos = true) {
  return {
    ...includeTamanhos(todasTamanhos),
    ...includeComboItens,
  };
}

/**
 * Valida e normaliza composição do combo.
 * Body: composicao: [{ tamanhoId, quantidade? }]
 * @returns {Promise<Array<{ itemProdutoId: number, tamanhoId: number, quantidade: number }>>}
 */
/**
 * Valida composição do combo.
 * Itens só podem ser da mesma categoria do combo (`categoriaId`).
 */
async function normalizarComposicao(composicao, { comboId, categoriaId } = {}) {
  if (composicao === undefined || composicao === null) return null;
  if (!Array.isArray(composicao)) {
    throw erroHttp(400, 'composicao deve ser uma lista');
  }
  if (composicao.length === 0) {
    throw erroHttp(400, 'Combo precisa de ao menos 1 item na composição');
  }
  if (categoriaId == null || !Number.isFinite(Number(categoriaId))) {
    throw erroHttp(400, 'categoriaId do combo é obrigatório para a composição');
  }
  const catId = Number(categoriaId);

  const vistos = new Set();
  const normalizados = [];

  for (const raw of composicao) {
    const tamanhoId = Number(raw?.tamanhoId);
    if (!Number.isFinite(tamanhoId)) {
      throw erroHttp(400, 'tamanhoId inválido na composição');
    }
    if (vistos.has(tamanhoId)) {
      throw erroHttp(400, 'Tamanho repetido na composição do combo');
    }
    vistos.add(tamanhoId);

    let quantidade = raw?.quantidade === undefined ? 1 : Number(raw.quantidade);
    if (!Number.isSafeInteger(quantidade) || quantidade < 1) {
      throw erroHttp(400, 'Quantidade do item do combo deve ser inteiro ≥ 1');
    }

    const tamanho = await prisma.tamanho.findUnique({
      where: { id: tamanhoId },
      include: { produto: true },
    });
    if (!tamanho || !tamanho.status) {
      throw erroHttp(404, `Tamanho ${tamanhoId} não encontrado na composição`);
    }
    if (tamanho.produto.tipo !== 'ITEM') {
      throw erroHttp(400, 'Só produtos do tipo ITEM entram na composição do combo');
    }
    if (!tamanho.produto.status) {
      throw erroHttp(400, `Produto "${tamanho.produto.nome}" está inativo`);
    }
    if (tamanho.produto.categoriaId !== catId) {
      throw erroHttp(
        400,
        `Item "${tamanho.produto.nome}" precisa ser da mesma categoria do combo`,
      );
    }
    if (comboId != null && tamanho.produtoId === comboId) {
      throw erroHttp(400, 'Combo não pode conter a si mesmo');
    }

    normalizados.push({
      itemProdutoId: tamanho.produtoId,
      tamanhoId: tamanho.id,
      quantidade,
    });
  }

  return normalizados;
}

async function sincronizarComposicao(tx, comboId, itens) {
  await tx.produtoComboItem.deleteMany({ where: { comboId } });
  if (!itens?.length) return;
  await tx.produtoComboItem.createMany({
    data: itens.map((i) => ({
      comboId,
      itemProdutoId: i.itemProdutoId,
      tamanhoId: i.tamanhoId,
      quantidade: i.quantidade,
    })),
  });
}

function serializarProduto(produto) {
  if (!produto) return null;
  const { comboItens, ...resto } = produto;
  const composicao = (comboItens ?? []).map((c) => ({
    id: c.id,
    tamanhoId: c.tamanhoId,
    itemProdutoId: c.itemProdutoId,
    quantidade: c.quantidade,
    nomeProduto: c.itemProduto?.nome ?? null,
    nomeTamanho: c.tamanho?.nome ?? null,
    precoCentavos: c.tamanho?.precoCentavos ?? 0,
  }));
  const somaSugestaoCentavos = composicao.reduce(
    (s, c) => s + c.precoCentavos * c.quantidade,
    0,
  );
  return {
    ...resto,
    composicao,
    somaSugestaoCentavos,
  };
}

/** Lista produtos. Filtros: todas=true inclui pausados; excluídos (`__del.`) nunca entram. */
export async function listarProdutos({ todas = false, categoriaId } = {}) {
  const where = {};
  if (!todas) {
    where.status = true;
    // Não listar órfãos de categoria pausada/excluída (PDV/cardápio público).
    where.categoria = { status: true };
  }
  if (categoriaId != null) {
    const id = Number(categoriaId);
    if (!Number.isFinite(id)) throw erroHttp(400, 'categoriaId inválido');
    where.categoriaId = id;
  }

  const lista = await prisma.produto.findMany({
    where,
    orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    include: includeProduto(todas),
  });
  const serializados = lista
    .filter((p) => !nomeFoiRemovido(p.nome))
    .map(serializarProduto);

  // * Selo Catálogo ↔ Estoque (sem_ficha | estoque_ok | com_ficha | parcial)
  try {
    const { statusEstoquePorProdutos } = await import('./estoque/vinculos.js');
    const mapa = await statusEstoquePorProdutos(
      serializados.map((p) => p.id),
    );
    return serializados.map((p) => ({
      ...p,
      estoque: mapa[p.id] || { selo: 'sem_ficha', label: 'sem ficha', temFicha: false },
    }));
  } catch {
    return serializados;
  }
}

export async function buscarProdutoPorId(id, { todasTamanhos = true } = {}) {
  const produto = await prisma.produto.findUnique({
    where: { id },
    include: includeProduto(todasTamanhos),
  });
  return serializarProduto(produto);
}

/**
 * Cria produto + tamanhos (+ composição se COMBO) em transação.
 * Body: { nome, descricao?, imageUrl?, tipo?, exigePreparo?, categoriaId,
 *         tamanhos: [...], composicao?: [{ tamanhoId, quantidade? }] }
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

  let composicao = null;
  if (tipo === 'COMBO') {
    composicao = await normalizarComposicao(body.composicao ?? [], {
      categoriaId: categoria.id,
    });
  } else if (body.composicao != null && Array.isArray(body.composicao) && body.composicao.length) {
    throw erroHttp(400, 'Só produtos COMBO podem ter composição');
  }

  const fiscal = normalizarFiscalProduto(body, { parcial: false });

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
        ...fiscal,
      },
    });

    await criarTamanhosDoProduto(tx, produto.id, body.tamanhos);
    if (composicao) {
      await sincronizarComposicao(tx, produto.id, composicao);
    }

    const completo = await tx.produto.findUniqueOrThrow({
      where: { id: produto.id },
      include: includeProduto(true),
    });
    return serializarProduto(completo);
  });
}

/**
 * Atualização parcial do produto.
 * Se `composicao` vier no body e o produto for COMBO, substitui a composição.
 */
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

  Object.assign(data, normalizarFiscalProduto(body, { parcial: true }));

  const tipoFinal = data.tipo ?? atual.tipo;
  const categoriaFinal =
    data.categoriaId !== undefined ? data.categoriaId : atual.categoriaId;
  let composicao = undefined;
  if (body.composicao !== undefined) {
    if (tipoFinal !== 'COMBO') {
      throw erroHttp(400, 'Só produtos COMBO podem ter composição');
    }
    composicao = await normalizarComposicao(body.composicao, {
      comboId: id,
      categoriaId: categoriaFinal,
    });
  }

  return prisma.$transaction(async (tx) => {
    if (Object.keys(data).length) {
      await tx.produto.update({ where: { id }, data });
    }
    if (composicao !== undefined) {
      await sincronizarComposicao(tx, id, composicao);
    }
    // Se virou ITEM, limpa composição antiga
    if (data.tipo === 'ITEM' && atual.tipo === 'COMBO') {
      await tx.produtoComboItem.deleteMany({ where: { comboId: id } });
    }

    const completo = await tx.produto.findUniqueOrThrow({
      where: { id },
      include: includeProduto(true),
    });
    return serializarProduto(completo);
  });
}

/**
 * Soft-delete (excluir): status=false + rename `.__del.{id}`.
 * Diferente de pausar (PUT status=false), some da listagem do cardápio
 * e libera o código dos tamanhos para recriar o item/combo.
 */
export async function desativarProduto(id) {
  const atual = await prisma.produto.findUnique({
    where: { id },
    include: { tamanhos: true },
  });
  if (!atual) throw erroHttp(404, 'Produto não encontrado');
  if (nomeFoiRemovido(atual.nome)) {
    return serializarProduto(
      await prisma.produto.findUniqueOrThrow({
        where: { id },
        include: includeProduto(true),
      }),
    );
  }

  const atualizado = await prisma.$transaction(async (tx) => {
    for (const tam of atual.tamanhos) {
      if (/\.__del\.\d+$/.test(tam.codigo)) continue;
      await tx.tamanho.update({
        where: { id: tam.id },
        data: {
          status: false,
          codigo: `${tam.codigo}.__del.${tam.id}`.slice(0, 80),
        },
      });
    }

    return tx.produto.update({
      where: { id },
      data: {
        status: false,
        nome: `${atual.nome}.__del.${id}`,
      },
      include: includeProduto(true),
    });
  });

  return serializarProduto(atualizado);
}
