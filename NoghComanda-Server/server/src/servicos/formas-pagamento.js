import { prisma } from '../db.js';
import { erroHttp, pegarCampos } from '../util/singleton.js';

const SEED = [
  { codigo: 'DINHEIRO', nome: 'Dinheiro', permiteTroco: true, ordem: 1 },
  { codigo: 'PIX', nome: 'Pix', permiteTroco: false, ordem: 2 },
  { codigo: 'DEBITO', nome: 'Cartão débito', permiteTroco: false, ordem: 3 },
  { codigo: 'CREDITO', nome: 'Cartão crédito', permiteTroco: false, ordem: 4 },
  { codigo: 'VALE', nome: 'Vale / cortesia', permiteTroco: false, ordem: 5 },
  { codigo: 'OUTRO', nome: 'Outro', permiteTroco: false, ordem: 6 },
];

export async function garantirFormasPagamento() {
  for (const f of SEED) {
    await prisma.formaPagamento.upsert({
      where: { codigo: f.codigo },
      create: { ...f, status: true },
      update: {},
    });
  }
}

export async function listarFormasPagamento({ todas = false } = {}) {
  await garantirFormasPagamento();
  return prisma.formaPagamento.findMany({
    where: todas ? {} : { status: true },
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
  });
}

export async function atualizarFormaPagamento(id, body = {}) {
  await garantirFormasPagamento();
  const atual = await prisma.formaPagamento.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Forma de pagamento não encontrada');

  const data = pegarCampos(body, ['nome', 'status', 'ordem', 'permiteTroco']);
  if (data.nome !== undefined) {
    const n = String(data.nome).trim();
    if (n.length < 2) throw erroHttp(400, 'nome inválido');
    data.nome = n;
  }
  if (data.status !== undefined) data.status = Boolean(data.status);
  if (data.permiteTroco !== undefined) data.permiteTroco = Boolean(data.permiteTroco);
  if (data.ordem !== undefined) {
    const o = Number(data.ordem);
    if (!Number.isSafeInteger(o)) throw erroHttp(400, 'ordem inválida');
    data.ordem = o;
  }

  return prisma.formaPagamento.update({ where: { id }, data });
}
