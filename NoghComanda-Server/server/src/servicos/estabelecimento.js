import { prisma } from '../db.js';
import { garantirUm, pegarCampos, erroHttp } from '../util/singleton.js';

const CAMPOS = [
  'nomeFantasia',
  'razaoSocial',
  'cnpj',
  'telefone',
  'whatsapp',
  'email',
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
  'imageUrl',
  'lat',
  'lng',
];

export async function obterEstabelecimento() {
  return garantirUm(prisma, 'estabelecimento');
}

export async function atualizarEstabelecimento(body = {}) {
  const atual = await garantirUm(prisma, 'estabelecimento');
  const data = pegarCampos(body, CAMPOS);

  if (data.uf != null) {
    data.uf = String(data.uf).trim().toUpperCase().slice(0, 2) || null;
  }
  for (const k of CAMPOS) {
    if (data[k] === '') data[k] = null;
  }
  if (data.lat !== undefined && data.lat !== null) {
    const n = Number(data.lat);
    if (!Number.isFinite(n)) throw erroHttp(400, 'lat inválida');
    data.lat = n;
  }
  if (data.lng !== undefined && data.lng !== null) {
    const n = Number(data.lng);
    if (!Number.isFinite(n)) throw erroHttp(400, 'lng inválida');
    data.lng = n;
  }

  return prisma.estabelecimento.update({ where: { id: atual.id }, data });
}
