import { prisma } from '../db.js';
import { garantirUm, pegarCampos, erroHttp } from '../util/singleton.js';

const MODOS = new Set(['FIXA', 'POR_KM', 'FAIXAS']);

const CAMPOS = [
  'modoTaxa',
  'taxaFixaCentavos',
  'taxaPorKmCentavos',
  'taxaMinimaCentavos',
  'raioMaxMetros',
];

function includeFaixas() {
  return {
    faixas: {
      where: { status: true },
      orderBy: [{ ordem: 'asc' }, { ateMetros: 'asc' }],
    },
  };
}

export async function obterConfigEntrega() {
  const cfg = await garantirUm(prisma, 'configEntrega');
  return prisma.configEntrega.findUniqueOrThrow({
    where: { id: cfg.id },
    include: includeFaixas(),
  });
}

export async function atualizarConfigEntrega(body = {}) {
  const atual = await garantirUm(prisma, 'configEntrega');
  const data = pegarCampos(body, CAMPOS);

  if (data.modoTaxa !== undefined) {
    const modo = String(data.modoTaxa).toUpperCase();
    if (!MODOS.has(modo)) {
      throw erroHttp(400, 'modoTaxa inválido. Use FIXA, POR_KM ou FAIXAS');
    }
    data.modoTaxa = modo;
  }

  for (const k of [
    'taxaFixaCentavos',
    'taxaPorKmCentavos',
    'taxaMinimaCentavos',
    'raioMaxMetros',
  ]) {
    if (data[k] === undefined) continue;
    if (data[k] === null || data[k] === '') {
      data[k] = null;
      continue;
    }
    const n = Number(data[k]);
    if (!Number.isSafeInteger(n) || n < 0) {
      throw erroHttp(400, `${k} inválido (inteiro >= 0)`);
    }
    data[k] = n;
  }

  if (data.taxaMinimaCentavos === null) data.taxaMinimaCentavos = 0;

  await prisma.configEntrega.update({ where: { id: atual.id }, data });
  return obterConfigEntrega();
}

/** Substitui a lista de faixas ativas (soft-desativa as antigas). */
export async function substituirFaixasEntrega(faixas) {
  if (!Array.isArray(faixas)) {
    throw erroHttp(400, 'Informe faixas: [{ ateMetros, taxaCentavos }]');
  }

  const cfg = await garantirUm(prisma, 'configEntrega');

  const normalizadas = faixas.map((f, i) => {
    const ateMetros = Number(f?.ateMetros);
    const taxaCentavos = Number(f?.taxaCentavos);
    if (!Number.isSafeInteger(ateMetros) || ateMetros <= 0) {
      throw erroHttp(400, `faixas[${i}].ateMetros inválido`);
    }
    if (!Number.isSafeInteger(taxaCentavos) || taxaCentavos < 0) {
      throw erroHttp(400, `faixas[${i}].taxaCentavos inválido`);
    }
    return {
      ateMetros,
      taxaCentavos,
      ordem: i,
      status: true,
      configEntregaId: cfg.id,
    };
  });

  const ordenadas = [...normalizadas].sort((a, b) => a.ateMetros - b.ateMetros);
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].ateMetros === ordenadas[i - 1].ateMetros) {
      throw erroHttp(400, 'Faixas não podem ter o mesmo ateMetros');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.faixaEntrega.updateMany({
      where: { configEntregaId: cfg.id, status: true },
      data: { status: false },
    });
    if (normalizadas.length) {
      await tx.faixaEntrega.createMany({ data: normalizadas });
    }
  });

  return obterConfigEntrega();
}

export async function listarFaixasEntrega({ todas = false } = {}) {
  const cfg = await garantirUm(prisma, 'configEntrega');
  return prisma.faixaEntrega.findMany({
    where: {
      configEntregaId: cfg.id,
      ...(todas ? {} : { status: true }),
    },
    orderBy: [{ ordem: 'asc' }, { ateMetros: 'asc' }],
  });
}
