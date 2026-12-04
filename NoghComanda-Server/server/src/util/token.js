/**
 * Token HMAC simples (sem dependência JWT).
 * Payload: { papel: 'conta'|'usuario', id, exp, ... }
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

const TTL_SEGUNDOS = 60 * 60 * 24 * 7; // 7 dias

function secret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.CONTA_SENHA ||
    'nogh-dev-secret-troque-em-producao'
  );
}

function b64url(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function deB64url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function criarToken(payload) {
  const corpo = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + TTL_SEGUNDOS,
  };
  const body = b64url(JSON.stringify(corpo));
  const sig = b64url(createHmac('sha256', secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verificarToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const esperado = b64url(createHmac('sha256', secret()).update(body).digest());
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(esperado);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  let payload;
  try {
    payload = JSON.parse(deB64url(body));
  } catch {
    return null;
  }
  if (!payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  if (payload.papel !== 'conta' && payload.papel !== 'usuario') return null;
  if (!Number.isFinite(Number(payload.id))) return null;
  return payload;
}

export function tokenDaConta(conta) {
  return criarToken({
    papel: 'conta',
    id: conta.id,
    email: conta.email,
  });
}

export function tokenDoUsuario(usuario) {
  return criarToken({
    papel: 'usuario',
    id: usuario.id,
    login: usuario.login,
    permissoes: Array.isArray(usuario.permissoes) ? usuario.permissoes : [],
  });
}
