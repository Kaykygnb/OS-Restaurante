/**
 * Helpers de ACL por domínio (além do auth básico).
 */

import { ehConta, usuarioPode } from './auth.js';

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Conta OU qualquer uma das chaves. */
export function exigirQualquer(...chaves) {
  return (req, _res, next) => {
    if (ehConta(req)) return next();
    if (chaves.some((c) => usuarioPode(req, c))) return next();
    return next(erroHttp(403, 'Sem permissão'));
  };
}

export const ACL_CATALOGO_LER = exigirQualquer(
  'catalogo.ver',
  'app.catalogo',
  'vendas.abrir',
  'vendas.editar',
  'app.vendas',
  'app.pdv',
);

export const ACL_CATALOGO_CRIAR = exigirQualquer('catalogo.criar');
export const ACL_CATALOGO_EDITAR = exigirQualquer('catalogo.editar');
export const ACL_CATALOGO_EXCLUIR = exigirQualquer('catalogo.excluir');

export const ACL_VENDAS_LER = exigirQualquer(
  'vendas.ver_historico',
  'vendas.abrir',
  'vendas.editar',
  'vendas.pagar',
  'app.vendas',
  'app.pdv',
);

export const ACL_VENDAS_ABRIR = exigirQualquer('vendas.abrir');
export const ACL_VENDAS_EDITAR = exigirQualquer('vendas.editar');
export const ACL_VENDAS_PAGAR = exigirQualquer('vendas.pagar');
export const ACL_VENDAS_CANCELAR_ITEM = exigirQualquer('vendas.cancelar_item');
export const ACL_VENDAS_CANCELAR = exigirQualquer('vendas.cancelar_venda');
export const ACL_VENDAS_ESTORNAR = exigirQualquer('vendas.estornar_pagamento');
