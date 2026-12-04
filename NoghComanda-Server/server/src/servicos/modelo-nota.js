/**
 * Layout da nota NÃO fiscal / comprovante (singleton).
 */

import { prisma } from '../db.js';
import { garantirUm, pegarCampos } from '../util/singleton.js';

const CAMPOS = [
  'mostrarLogo',
  'mostrarCnpj',
  'mostrarEndereco',
  'mostrarTelefone',
  'cabecalhoExtra',
  'rodape',
  'mensagemAgradecimento',
  'mostrarTaxaServico',
  'mostrarTaxaEntrega',
];

const BOOLS = [
  'mostrarLogo',
  'mostrarCnpj',
  'mostrarEndereco',
  'mostrarTelefone',
  'mostrarTaxaServico',
  'mostrarTaxaEntrega',
];

export async function obterModeloNota() {
  return garantirUm(prisma, 'modeloNotaNaoFiscal');
}

export async function atualizarModeloNota(body = {}) {
  const atual = await garantirUm(prisma, 'modeloNotaNaoFiscal');
  const data = pegarCampos(body, CAMPOS);

  for (const k of BOOLS) {
    if (data[k] !== undefined) data[k] = Boolean(data[k]);
  }
  for (const k of ['cabecalhoExtra', 'rodape', 'mensagemAgradecimento']) {
    if (data[k] === '') data[k] = null;
  }

  return prisma.modeloNotaNaoFiscal.update({
    where: { id: atual.id },
    data,
  });
}
