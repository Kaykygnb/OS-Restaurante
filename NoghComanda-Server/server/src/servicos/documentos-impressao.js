/**
 * Config por tipo de documento (vias, modo, impressora destino).
 * Seed automático dos tipos de negócio na 1ª listagem.
 */

import { prisma } from '../db.js';
import { erroHttp } from '../util/singleton.js';

/** Tipos de negócio (sem TESTE — teste é só endpoint). */
export const TIPOS_DOCUMENTO = [
  'PRODUCAO',
  'PEDIDO_MESA',
  'PEDIDO_BALCAO',
  'PEDIDO_ENTREGA',
  'PEDIDO_RETIRADA',
  'PRE_CONTA',
  'COMPROVANTE',
  'EXPEDICAO',
  'CANCELAMENTO',
  'RELATORIO_CAIXA',
];

const MODOS = new Set(['AUTOMATICO', 'MANUAL', 'NUNCA']);

const DEFAULTS = {
  PRODUCAO: { modo: 'AUTOMATICO', vias: 1 },
  PEDIDO_MESA: { modo: 'MANUAL', vias: 1 },
  PEDIDO_BALCAO: { modo: 'AUTOMATICO', vias: 1 },
  PEDIDO_ENTREGA: { modo: 'AUTOMATICO', vias: 1 },
  PEDIDO_RETIRADA: { modo: 'AUTOMATICO', vias: 1 },
  PRE_CONTA: { modo: 'MANUAL', vias: 1 },
  COMPROVANTE: { modo: 'AUTOMATICO', vias: 1, abreGaveta: true },
  EXPEDICAO: { modo: 'AUTOMATICO', vias: 1 },
  CANCELAMENTO: { modo: 'AUTOMATICO', vias: 1 },
  RELATORIO_CAIXA: { modo: 'MANUAL', vias: 1 },
};

async function garantirDocumentos() {
  for (const tipo of TIPOS_DOCUMENTO) {
    const def = DEFAULTS[tipo] || { modo: 'AUTOMATICO', vias: 1 };
    await prisma.configDocumento.upsert({
      where: { tipo },
      create: {
        tipo,
        modo: def.modo,
        vias: def.vias,
        abreGaveta: Boolean(def.abreGaveta),
      },
      update: {},
    });
  }
}

export async function listarDocumentosImpressao() {
  await garantirDocumentos();
  return prisma.configDocumento.findMany({
    orderBy: { tipo: 'asc' },
    include: {
      impressora: {
        select: { id: true, nome: true, status: true, ultimoStatus: true },
      },
    },
  });
}

export async function atualizarDocumentoImpressao(tipoRaw, body = {}) {
  await garantirDocumentos();
  const tipo = String(tipoRaw || '').toUpperCase();
  if (!TIPOS_DOCUMENTO.includes(tipo)) {
    throw erroHttp(400, `tipo inválido. Use: ${TIPOS_DOCUMENTO.join(', ')}`);
  }

  const data = {};

  if (body.modo !== undefined) {
    const modo = String(body.modo).toUpperCase();
    if (!MODOS.has(modo)) {
      throw erroHttp(400, 'modo inválido (AUTOMATICO | MANUAL | NUNCA)');
    }
    data.modo = modo;
  }

  if (body.vias !== undefined) {
    const vias = Number(body.vias);
    if (!Number.isSafeInteger(vias) || vias < 1 || vias > 5) {
      throw erroHttp(400, 'vias deve ser inteiro de 1 a 5');
    }
    data.vias = vias;
  }

  if (body.abreGaveta !== undefined) {
    data.abreGaveta = Boolean(body.abreGaveta);
  }

  if (body.impressoraId !== undefined) {
    if (body.impressoraId === null || body.impressoraId === '') {
      data.impressoraId = null;
    } else {
      const id = Number(body.impressoraId);
      if (!Number.isFinite(id)) throw erroHttp(400, 'impressoraId inválido');
      const imp = await prisma.impressora.findUnique({ where: { id } });
      if (!imp) throw erroHttp(404, 'Impressora não encontrada');
      data.impressoraId = id;
    }
  }

  return prisma.configDocumento.update({
    where: { tipo },
    data,
    include: {
      impressora: {
        select: { id: true, nome: true, status: true, ultimoStatus: true },
      },
    },
  });
}
