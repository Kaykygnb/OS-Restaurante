import { prisma } from '../db.js';
import { garantirUm, pegarCampos, erroHttp } from '../util/singleton.js';

const CAMPOS = [
  'ativo',
  'antecedenciaMinMinutos',
  'antecedenciaMaxHoras',
  'slotMinutos',
];

export async function obterAgendamento() {
  return garantirUm(prisma, 'configAgendamento');
}

export async function atualizarAgendamento(body = {}) {
  const atual = await garantirUm(prisma, 'configAgendamento');
  const data = pegarCampos(body, CAMPOS);

  if (data.ativo !== undefined) data.ativo = Boolean(data.ativo);

  for (const k of [
    'antecedenciaMinMinutos',
    'antecedenciaMaxHoras',
    'slotMinutos',
  ]) {
    if (data[k] === undefined) continue;
    const n = Number(data[k]);
    if (!Number.isSafeInteger(n) || n < 1) {
      throw erroHttp(400, `${k} inválido (inteiro >= 1)`);
    }
    data[k] = n;
  }

  return prisma.configAgendamento.update({ where: { id: atual.id }, data });
}
