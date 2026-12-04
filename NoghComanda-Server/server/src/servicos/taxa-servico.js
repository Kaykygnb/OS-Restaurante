import { prisma } from '../db.js';
import { garantirUm, pegarCampos, erroHttp } from '../util/singleton.js';

const CAMPOS = ['percentual', 'obrigatoria', 'apenasMesa'];

export async function obterTaxaServico() {
  return garantirUm(prisma, 'taxaServico');
}

export async function atualizarTaxaServico(body = {}) {
  const atual = await garantirUm(prisma, 'taxaServico');
  const data = pegarCampos(body, CAMPOS);

  if (data.percentual !== undefined) {
    const n = Number(data.percentual);
    if (!Number.isSafeInteger(n) || n < 0 || n > 100) {
      throw erroHttp(400, 'percentual inválido (0–100)');
    }
    data.percentual = n;
  }
  if (data.obrigatoria !== undefined) data.obrigatoria = Boolean(data.obrigatoria);
  if (data.apenasMesa !== undefined) data.apenasMesa = Boolean(data.apenasMesa);

  return prisma.taxaServico.update({ where: { id: atual.id }, data });
}
