/**
 * Cadastro de impressoras + teste real (envia cupom ESC/POS).
 */

import { prisma } from '../db.js';
import { montarCupomTeste } from '../impressao/escpos-teste.js';
import { imprimirRede } from '../impressao/rede.js';
import { imprimirSistema, listarImpressorasSistema } from '../impressao/sistema.js';
import { erroHttp, pegarCampos } from '../util/singleton.js';

const TIPOS = new Set(['REDE', 'SISTEMA']);

const CAMPOS = [
  'nome',
  'tipoConexao',
  'ip',
  'porta',
  'nomeSistema',
  'larguraPapelMm',
  'colunas',
  'temGuilhotina',
  'temGaveta',
  'status',
];

function includeImpressora() {
  return {
    categorias: {
      select: { categoriaId: true },
      orderBy: { categoriaId: 'asc' },
    },
  };
}

export function serializarImpressora(imp) {
  if (!imp) return null;
  return {
    ...imp,
    categoriaIds: (imp.categorias ?? []).map((c) => c.categoriaId),
    categorias: undefined,
  };
}

function validarPayload(body, { parcial = false } = {}) {
  const data = pegarCampos(body, CAMPOS);

  if (!parcial || body.nome !== undefined) {
    const nome = String(data.nome ?? '').trim();
    if (nome.length < 2) throw erroHttp(400, 'Informe o nome da impressora (≥ 2)');
    data.nome = nome;
  }

  if (data.tipoConexao !== undefined) {
    const t = String(data.tipoConexao).toUpperCase();
    if (!TIPOS.has(t)) throw erroHttp(400, 'tipoConexao inválido (REDE | SISTEMA)');
    data.tipoConexao = t;
  }

  if (data.porta !== undefined && data.porta !== null) {
    const p = Number(data.porta);
    if (!Number.isSafeInteger(p) || p < 1 || p > 65535) {
      throw erroHttp(400, 'porta inválida');
    }
    data.porta = p;
  }

  if (data.larguraPapelMm !== undefined) {
    const l = Number(data.larguraPapelMm);
    if (![58, 80].includes(l)) {
      throw erroHttp(400, 'larguraPapelMm deve ser 58 ou 80');
    }
    data.larguraPapelMm = l;
    if (body.colunas === undefined) {
      data.colunas = l === 58 ? 32 : 48;
    }
  }

  if (data.colunas !== undefined) {
    const c = Number(data.colunas);
    if (!Number.isSafeInteger(c) || c < 16 || c > 64) {
      throw erroHttp(400, 'colunas inválidas');
    }
    data.colunas = c;
  }

  for (const k of ['temGuilhotina', 'temGaveta', 'status']) {
    if (data[k] !== undefined) data[k] = Boolean(data[k]);
  }

  if (data.ip === '') data.ip = null;
  if (data.nomeSistema === '') data.nomeSistema = null;

  return data;
}

export async function listarImpressoras({ todas = false } = {}) {
  const lista = await prisma.impressora.findMany({
    where: todas ? {} : { status: true },
    orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    include: includeImpressora(),
  });
  return lista.map(serializarImpressora);
}

export async function buscarImpressora(id) {
  const imp = await prisma.impressora.findUnique({
    where: { id },
    include: includeImpressora(),
  });
  return serializarImpressora(imp);
}

export async function criarImpressora(body = {}) {
  const data = validarPayload(body, { parcial: false });
  if (!data.tipoConexao) data.tipoConexao = 'REDE';
  if (data.tipoConexao === 'REDE' && !data.ip) {
    throw erroHttp(400, 'Informe o IP da impressora de rede');
  }
  if (data.tipoConexao === 'SISTEMA' && !data.nomeSistema) {
    throw erroHttp(400, 'Informe o nomeSistema da impressora');
  }
  if (data.status === undefined) data.status = true;

  const criada = await prisma.impressora.create({
    data,
    include: includeImpressora(),
  });
  return serializarImpressora(criada);
}

export async function atualizarImpressora(id, body = {}) {
  const atual = await prisma.impressora.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Impressora não encontrada');

  const data = validarPayload(body, { parcial: true });
  const atualizada = await prisma.impressora.update({
    where: { id },
    data,
    include: includeImpressora(),
  });
  return serializarImpressora(atualizada);
}

export async function desativarImpressora(id) {
  const atual = await prisma.impressora.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Impressora não encontrada');

  const atualizada = await prisma.impressora.update({
    where: { id },
    data: { status: false, ultimoStatus: 'INATIVA' },
    include: includeImpressora(),
  });
  return serializarImpressora(atualizada);
}

/** Liga categorias à impressora (produção). Substitui a lista. */
export async function definirCategoriasImpressora(id, categoriaIds) {
  const impressora = await prisma.impressora.findUnique({ where: { id } });
  if (!impressora) throw erroHttp(404, 'Impressora não encontrada');

  if (!Array.isArray(categoriaIds)) {
    throw erroHttp(400, 'Informe categoriaIds: number[]');
  }
  const ids = [...new Set(categoriaIds.map(Number))];
  if (ids.some((n) => !Number.isFinite(n))) {
    throw erroHttp(400, 'categoriaIds inválidos');
  }

  if (ids.length) {
    const cats = await prisma.categoria.findMany({
      where: { id: { in: ids } },
      select: { id: true, nome: true },
    });
    const validas = cats.filter((c) => !/\.__del\.\d+$/.test(c.nome));
    if (validas.length !== ids.length) {
      throw erroHttp(404, 'Uma ou mais categorias não existem');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.impressoraCategoria.deleteMany({ where: { impressoraId: id } });
    if (ids.length) {
      await tx.impressoraCategoria.createMany({
        data: ids.map((categoriaId) => ({ impressoraId: id, categoriaId })),
      });
    }
  });

  return buscarImpressora(id);
}

/**
 * Testa a impressora enviando um cupom ESC/POS de verdade.
 * REDE: TCP RAW no ip:porta (padrão 9100).
 * SISTEMA: winspool / CUPS RAW (ou TCP se a fila apontar pra IP:porta).
 */
export async function testarImpressora(id) {
  const impressora = await prisma.impressora.findUnique({ where: { id } });
  if (!impressora) throw erroHttp(404, 'Impressora não encontrada');
  if (!impressora.status) throw erroHttp(400, 'Impressora está desativada');

  const cupom = montarCupomTeste({
    nome: impressora.nome,
    colunas: impressora.colunas === 32 ? 32 : 48,
    cortar: impressora.temGuilhotina !== false,
  });

  let ultimoStatus = 'DESCONHECIDO';
  let ultimoErro = null;
  let mensagem = '';
  let ok = false;

  try {
    if (impressora.tipoConexao === 'REDE') {
      if (!impressora.ip) throw erroHttp(400, 'Impressora sem IP configurado');
      const porta = impressora.porta || 9100;
      await imprimirRede(impressora.ip, porta, cupom);
      ultimoStatus = 'ONLINE';
      mensagem = `Cupom de teste enviado para ${impressora.ip}:${porta}`;
      ok = true;
    } else {
      if (!impressora.nomeSistema) {
        throw erroHttp(400, 'Impressora SISTEMA sem nomeSistema');
      }
      const lista = await listarImpressorasSistema();
      const achou = lista.find(
        (p) =>
          p.nome.toLocaleLowerCase('pt-BR') ===
          impressora.nomeSistema.toLocaleLowerCase('pt-BR'),
      );
      if (!achou) {
        throw new Error(
          `"${impressora.nomeSistema}" não está instalada/visível neste SO (${process.platform})`,
        );
      }
      await imprimirSistema(achou.nome, cupom);
      ultimoStatus = 'ONLINE';
      mensagem = `Cupom de teste enviado para "${achou.nome}"`;
      ok = true;
    }
  } catch (err) {
    if (err?.statusCode) throw err;
    ultimoStatus = 'ERRO';
    ultimoErro = err instanceof Error ? err.message : String(err);
    mensagem = `Falha ao imprimir teste: ${ultimoErro}`;
  }

  const atualizada = await prisma.impressora.update({
    where: { id },
    data: {
      ultimoStatus,
      ultimoErro,
      testadoEm: new Date(),
    },
    include: includeImpressora(),
  });

  return {
    ok,
    mensagem,
    impressora: serializarImpressora(atualizada),
  };
}
