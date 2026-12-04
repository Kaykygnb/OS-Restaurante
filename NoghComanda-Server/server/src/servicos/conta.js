/**
 * Conta do painel (dono/admin).
 * Login: e-mail + senha livre. Não confundir com `usuario` (PIN 4 dígitos / PDV).
 */

import { prisma } from '../db.js';
import { hashSenhaTexto, verificarSenhaTexto } from '../util/senha.js';

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

function limparEmail(email) {
  const e = String(email ?? '')
    .trim()
    .toLowerCase();
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    throw erroHttp(400, 'E-mail inválido');
  }
  return e;
}

function semSenha(c) {
  if (!c) return null;
  const { senhaHash: _, ...resto } = c;
  return resto;
}

/**
 * Garante 1 conta admin a partir de CONTA_EMAIL / CONTA_SENHA no .env.
 * Em boot local de teste, sincroniza e-mail/senha do env.
 */
export async function garantirContaDoEnv() {
  const emailRaw = process.env.CONTA_EMAIL;
  const senha = process.env.CONTA_SENHA;
  if (!emailRaw || !senha) {
    console.warn(
      '[conta] CONTA_EMAIL / CONTA_SENHA não definidos — login do painel indisponível.',
    );
    return null;
  }

  const email = limparEmail(emailRaw);
  const senhaHash = hashSenhaTexto(senha);
  const atual = await prisma.conta.findFirst({ orderBy: { id: 'asc' } });

  if (!atual) {
    const criada = await prisma.conta.create({
      data: {
        email,
        senhaHash,
        nome: 'Administrador',
        status: true,
      },
    });
    console.log(`[conta] Conta criada: ${criada.email}`);
    return semSenha(criada);
  }

  const atualizada = await prisma.conta.update({
    where: { id: atual.id },
    data: {
      email,
      senhaHash,
      status: true,
      nome: atual.nome || 'Administrador',
    },
  });
  console.log(`[conta] Conta pronta: ${atualizada.email}`);
  return semSenha(atualizada);
}

/** Body: `{ email, senha }` */
export async function autenticarConta(body) {
  let email;
  try {
    email = limparEmail(body.email);
  } catch {
    throw erroHttp(401, 'E-mail ou senha inválidos');
  }
  const senha = String(body.senha ?? '');
  if (!senha) throw erroHttp(401, 'E-mail ou senha inválidos');

  const c = await prisma.conta.findUnique({ where: { email } });
  if (!c || !c.status || !verificarSenhaTexto(senha, c.senhaHash)) {
    throw erroHttp(401, 'E-mail ou senha inválidos');
  }
  return semSenha(c);
}

export async function buscarConta(id) {
  const c = await prisma.conta.findUnique({ where: { id: Number(id) } });
  return semSenha(c);
}
