/**
 * Proxy para o serviço de emissão Focus na VPS
 * (`Vps/Emissao_notas/Focus`).
 *
 * FOCUS_EMISSAO_URL — ex.: http://127.0.0.1:4100
 * FOCUS_SERVICE_KEY — opcional; enviado como X-Focus-Key
 */

import { erroHttp } from '../util/singleton.js';

function soDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

function baseUrl() {
  return String(process.env.FOCUS_EMISSAO_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
}

function serviceKey() {
  return String(process.env.FOCUS_SERVICE_KEY ?? '').trim();
}

/**
 * Consulta CNPJ via serviço Focus na VPS.
 * Sem URL configurada → null (caller usa fallback público).
 *
 * @param {string} cnpjBruto
 */
export async function consultarCnpjFocus(cnpjBruto) {
  const cnpj = soDigitos(cnpjBruto);
  if (cnpj.length !== 14) return null;

  const base = baseUrl();
  if (!base) return null;

  const headers = { Accept: 'application/json' };
  const key = serviceKey();
  if (key) headers['X-Focus-Key'] = key;

  let res;
  try {
    res = await fetch(`${base}/cnpj/${cnpj}`, { headers });
  } catch (err) {
    throw erroHttp(
      502,
      `Serviço Focus inacessível (${base}): ${err instanceof Error ? err.message : 'erro de rede'}`,
    );
  }

  if (res.status === 404) return null;
  if (res.status === 401) {
    throw erroHttp(502, 'Chave do serviço Focus inválida');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg =
      typeof body?.erro === 'string'
        ? body.erro
        : `Focus CNPJ falhou (${res.status})`;
    throw erroHttp(502, msg);
  }

  const dados = await res.json();
  if (!dados?.razaoSocial) return null;
  return dados;
}
