import { prisma } from '../db.js';
import {
  CAMPOS_FLUXO,
  DEFAULTS,
  parseFluxo,
  serializarFluxo,
  validarFluxo,
} from '../util/fluxo-pedido.js';
import { erroHttp, garantirUm, pegarCampos } from '../util/singleton.js';

const CAMPOS_BOOL = [
  'aceitaMesa',
  'aceitaBalcao',
  'aceitaEntrega',
  'aceitaRetirada',
  'pularPreparoNoDelivery',
];

const CAMPOS_FLUXO_KEYS = Object.keys(CAMPOS_FLUXO);

export function serializarOperacao(op) {
  if (!op) return null;
  return {
    ...op,
    fluxoMesaBalcao: parseFluxo(op.fluxoMesaBalcao, DEFAULTS.fluxoMesaBalcao),
    fluxoEntrega: parseFluxo(op.fluxoEntrega, DEFAULTS.fluxoEntrega),
    fluxoRetirada: parseFluxo(op.fluxoRetirada, DEFAULTS.fluxoRetirada),
  };
}

export async function obterOperacao() {
  return serializarOperacao(await garantirUm(prisma, 'operacao'));
}

export async function atualizarOperacao(body = {}) {
  const atual = await garantirUm(prisma, 'operacao');
  const data = pegarCampos(body, [...CAMPOS_BOOL, ...CAMPOS_FLUXO_KEYS]);

  for (const k of CAMPOS_BOOL) {
    if (data[k] !== undefined) data[k] = Boolean(data[k]);
  }

  for (const campo of CAMPOS_FLUXO_KEYS) {
    if (body[campo] === undefined) continue;
    const canalKey = CAMPOS_FLUXO[campo];
    try {
      const normalizado = validarFluxo(canalKey, body[campo]);
      data[campo] = serializarFluxo(normalizado);
    } catch (err) {
      throw erroHttp(err.status || 400, err.message);
    }
  }

  const atualizado = await prisma.operacao.update({
    where: { id: atual.id },
    data,
  });
  return serializarOperacao(atualizado);
}
