/**
 * Serviço de categorias — regras de negócio do Cardápio (Gerently).
 *
 * Camada chamada pelas rotas em `src/rotas/categorias.js`.
 * Persistência via Prisma/SQLite (`model categoria` no schema).
 *
 * ─── Modelo mental ───────────────────────────────────────────────
 *  status=true          → ativa (aparece no cardápio operacional)
 *  status=false         → pausada (ainda “existe”; nome continua ocupado)
 *  nome termina em
 *    `.__del.{id}`      → excluída (soft-delete); some da UI e libera o nome
 *
 * ─── Por que soft-delete com rename? ─────────────────────────────
 * O campo `nome` é @unique. Se só marcássemos status=false na exclusão,
 * o nome ficaria preso e “criar de novo” falhava ou reativava a antiga.
 * Ao renomear para `Bebidas.__del.3`, o nome "Bebidas" fica livre para
 * um registro novo (sempre ativo). Pause NÃO renomeia — só muda status.
 *
 * ─── Erros ───────────────────────────────────────────────────────
 * Lançamos `Error` com `.status` HTTP (400 / 404 / 409).
 * O middleware `erros.js` transforma isso em `{ erro: message }`.
 */

import { prisma } from '../db.js';
import {
  parseTamanhosPadrao,
  serializarTamanhosPadrao,
} from '../util/tamanhos-padrao.js';

/** Resposta estável da API (tamanhosPadrao sempre array). */
export function serializarCategoria(c) {
  if (!c) return null;
  return {
    id: c.id,
    nome: c.nome,
    ordem: c.ordem,
    status: c.status,
    tamanhosPadrao: parseTamanhosPadrao(c.tamanhosPadrao),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

/** Comparação de nome case-insensitive, locale pt-BR (ex.: "Bebidas" == "bebidas"). */
function normalizarNome(nome) {
  return String(nome ?? '')
    .trim()
    .toLocaleLowerCase('pt-BR');
}

/**
 * Detecta soft-delete pelo sufixo `.__del.{id}` no nome.
 * Esses registros nunca devem aparecer na listagem da UI nem
 * bloquear criação de uma categoria com o nome original.
 */
function nomeFoiRemovido(nome) {
  return /\.__del\.\d+$/.test(String(nome ?? ''));
}

/**
 * Procura categoria com o mesmo nome (ignorando maiúsculas),
 * pulando registros já excluídos e, opcionalmente, um id (útil no rename).
 *
 * SQLite/Prisma não tem collation pt-BR case-insensitive nativa aqui,
 * então carregamos o necessário e comparamos em JS.
 */
async function buscarPorNomeIgnorandoCaso(nome, { ignorarId } = {}) {
  const alvo = normalizarNome(nome);
  const categorias = await prisma.categoria.findMany({
    select: { id: true, nome: true, status: true, ordem: true },
  });

  return (
    categorias.find((c) => {
      if (ignorarId != null && c.id === ignorarId) return false;
      if (nomeFoiRemovido(c.nome)) return false;
      return normalizarNome(c.nome) === alvo;
    }) ?? null
  );
}

/**
 * Lista categorias ordenadas por `ordem`.
 *
 * @param {{ todas?: boolean }} opts
 *   - todas=false → só ativas (status=true)
 *   - todas=true  → ativas + pausadas (o front do Cardápio usa isso)
 * Em ambos os casos, excluídas (`__del.`) são filtradas.
 */
export async function listarCategorias({ todas = false } = {}) {
  const categorias = await prisma.categoria.findMany({
    where: todas ? {} : { status: true },
    orderBy: { ordem: 'asc' },
  });

  return categorias
    .filter((c) => !nomeFoiRemovido(c.nome))
    .map(serializarCategoria);
}

/** Busca por PK. Pode retornar excluída/pausada se ainda existir no banco. */
export async function buscarCategoriaPorId(id) {
  return serializarCategoria(
    await prisma.categoria.findUnique({ where: { id } }),
  );
}

/**
 * Cria categoria sempre com status=true.
 * Não reativa pausadas: se o nome já existir (ativa ou pausada) → 409.
 */
export async function criarCategoria({ nome, ordem, tamanhosPadrao }) {
  const nomeLimpo = nome.trim();
  if (nomeLimpo.length < 2) {
    const erro = new Error('Nome da categoria deve ter pelo menos 2 caracteres');
    erro.status = 400;
    throw erro;
  }

  const existente = await buscarPorNomeIgnorandoCaso(nomeLimpo);
  if (existente) {
    const erro = new Error(
      existente.status
        ? `Já existe a categoria "${existente.nome}". Altere o nome.`
        : `Já existe a categoria "${existente.nome}" (pausada). Altere o nome ou despause a existente.`,
    );
    erro.status = 409;
    throw erro;
  }

  // Próxima ordem = última ativa + 1 (ou 1 se não houver nenhuma)
  const ultima = await prisma.categoria.findFirst({
    where: { status: true },
    orderBy: { ordem: 'desc' },
    select: { ordem: true },
  });

  const criado = await prisma.categoria.create({
    data: {
      nome: nomeLimpo,
      ordem: ordem ?? (ultima?.ordem ?? 0) + 1,
      // ! Sempre ativa na criação — nunca herdar pausa de registro antigo
      status: true,
      tamanhosPadrao:
        tamanhosPadrao === undefined
          ? null
          : serializarTamanhosPadrao(tamanhosPadrao),
    },
  });
  return serializarCategoria(criado);
}

/**
 * Atualização parcial: nome e/ou ordem e/ou status e/ou tamanhosPadrao.
 * Rename também valida unicidade (case-insensitive), ignorando o próprio id.
 */
export async function atualizarCategoria(id, { nome, ordem, status, tamanhosPadrao }) {
  const data = {};

  if (nome !== undefined) {
    const nomeLimpo = nome.trim();
    if (nomeLimpo.length < 2) {
      const erro = new Error('Nome deve ter pelo menos 2 caracteres');
      erro.status = 400;
      throw erro;
    }

    const conflito = await buscarPorNomeIgnorandoCaso(nomeLimpo, {
      ignorarId: id,
    });
    if (conflito) {
      const erro = new Error(
        `Já existe a categoria "${conflito.nome}". Altere o nome.`,
      );
      erro.status = 409;
      throw erro;
    }
    data.nome = nomeLimpo;
  }

  if (ordem !== undefined) data.ordem = ordem;
  if (status !== undefined) data.status = status;
  if (tamanhosPadrao !== undefined) {
    data.tamanhosPadrao = serializarTamanhosPadrao(tamanhosPadrao);
  }

  return serializarCategoria(
    await prisma.categoria.update({
      where: { id },
      data,
    }),
  );
}

/**
 * Soft-delete (Excluir na UI):
 * 1. produtos da categoria: move para `moverParaId` OU soft-delete (status=false)
 * 2. categoria: status=false + nome = `{nomeOriginal}.__del.{id}`
 *
 * Body opcional: `{ moverParaId?: number }`
 * - com destino → move todos os produtos e só exclui a categoria
 * - sem destino → soft-delete em cascata dos produtos + categoria
 *
 * Diferente de Pausar, que só altera `status` e mantém o nome.
 */
export async function desativarCategoria(id, { moverParaId } = {}) {
  const categoria = await prisma.categoria.findUnique({ where: { id } });
  if (!categoria) {
    const erro = new Error('Categoria não encontrada');
    erro.status = 404;
    throw erro;
  }
  if (nomeFoiRemovido(categoria.nome)) {
    const erro = new Error('Categoria já excluída');
    erro.status = 409;
    throw erro;
  }

  let destinoId = null;
  if (moverParaId !== undefined && moverParaId !== null && moverParaId !== '') {
    destinoId = Number(moverParaId);
    if (!Number.isFinite(destinoId) || destinoId === id) {
      const erro = new Error('Categoria de destino inválida');
      erro.status = 400;
      throw erro;
    }
    const destino = await prisma.categoria.findUnique({ where: { id: destinoId } });
    if (!destino || nomeFoiRemovido(destino.nome)) {
      const erro = new Error('Categoria de destino não encontrada');
      erro.status = 404;
      throw erro;
    }
  }

  const nomeExcluido = `${categoria.nome}.__del.${id}`;

  return prisma.$transaction(async (tx) => {
    let produtosAfetados = 0;

    if (destinoId != null) {
      const movidos = await tx.produto.updateMany({
        where: { categoriaId: id },
        data: { categoriaId: destinoId },
      });
      produtosAfetados = movidos.count;
    } else {
      const desativados = await tx.produto.updateMany({
        where: { categoriaId: id, status: true },
        data: { status: false },
      });
      produtosAfetados = desativados.count;
    }

    const atualizada = await tx.categoria.update({
      where: { id },
      data: {
        status: false,
        nome: nomeExcluido,
      },
    });

    return {
      ...atualizada,
      produtosAfetados,
      produtosMovidos: destinoId != null,
      moverParaId: destinoId,
    };
  });
}
