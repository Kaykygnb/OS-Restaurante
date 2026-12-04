/**
 * Hash de senha com scrypt (Node nativo).
 * - Usuário (PDV): exatamente 4 dígitos → `hashSenha` / `verificarSenha`
 * - Conta (painel): senha livre (≥6) → `hashSenhaTexto` / `verificarSenhaTexto`
 * Formato: `saltHex:hashHex`
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function validarSenha4Digitos(senha) {
  const texto = String(senha ?? '');
  if (!/^\d{4}$/.test(texto)) {
    const err = new Error('Senha deve ter exatamente 4 dígitos');
    err.status = 400;
    throw err;
  }
  return texto;
}

function scryptHash(texto) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(texto, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function hashSenhaTexto(senha) {
  const texto = String(senha ?? '');
  if (texto.length < 6) {
    const err = new Error('Senha deve ter ao menos 6 caracteres');
    err.status = 400;
    throw err;
  }
  return scryptHash(texto);
}

export function verificarSenhaTexto(senha, armazenado) {
  const [salt, hash] = String(armazenado ?? '').split(':');
  if (!salt || !hash) return false;
  try {
    const tentado = scryptSync(String(senha ?? ''), salt, 64);
    const esperado = Buffer.from(hash, 'hex');
    if (esperado.length !== tentado.length) return false;
    return timingSafeEqual(tentado, esperado);
  } catch {
    return false;
  }
}

/** PIN do operador: exatamente 4 dígitos. */
export function hashSenha(senha) {
  return scryptHash(validarSenha4Digitos(senha));
}

export function verificarSenha(senha, armazenado) {
  try {
    validarSenha4Digitos(senha);
  } catch {
    return false;
  }
  return verificarSenhaTexto(senha, armazenado);
}
