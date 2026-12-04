/**
 * Autenticação da API.
 * Público: login + health. Demais rotas exigem Bearer token.
 */

import { verificarToken } from '../util/token.js';
import { temPermissao } from '../util/permissoes.js';

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Rotas liberadas sem token. */
export function ehRotaPublica(req) {
  const path = req.path || '';
  const method = req.method || 'GET';
  if (method === 'GET' && (path === '/health' || path === '/')) return true;
  // <img src> não envia Bearer — liberar só o arquivo WebP (lista/POST continuam auth).
  if (
    method === 'GET' &&
    /^\/uploads\/[0-9a-f-]{36}\.webp$/i.test(path)
  ) {
    return true;
  }
  if (method === 'POST' && path === '/conta/login') return true;
  if (method === 'POST' && path === '/usuarios/login') return true;
  return false;
}

export function exigirAuth(req, _res, next) {
  if (ehRotaPublica(req)) return next();

  const header = String(req.headers.authorization || '');
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) {
    return next(erroHttp(401, 'Não autenticado'));
  }
  const payload = verificarToken(m[1].trim());
  if (!payload) {
    return next(erroHttp(401, 'Sessão inválida ou expirada'));
  }

  req.auth = {
    papel: payload.papel,
    id: Number(payload.id),
    email: payload.email ?? null,
    login: payload.login ?? null,
    permissoes: Array.isArray(payload.permissoes) ? payload.permissoes : [],
  };
  next();
}

export function ehConta(req) {
  return req.auth?.papel === 'conta';
}

export function ehUsuario(req) {
  return req.auth?.papel === 'usuario';
}

export function usuarioPode(req, chave) {
  if (ehConta(req)) return true;
  return temPermissao(req.auth?.permissoes ?? [], chave);
}

/** Conta admin ou operador com caixa.ver_admin */
export function podeVerTodosCaixas(req) {
  return ehConta(req) || usuarioPode(req, 'caixa.ver_admin');
}

export function exigirConta(req, _res, next) {
  if (!ehConta(req)) {
    return next(erroHttp(403, 'Apenas a conta administrativa'));
  }
  next();
}

export function exigirPermissao(...chaves) {
  return (req, _res, next) => {
    if (ehConta(req)) return next();
    const ok = chaves.some((c) => usuarioPode(req, c));
    if (!ok) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    next();
  };
}
