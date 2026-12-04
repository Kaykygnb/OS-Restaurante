/**
 * Usuários: nome, login, senha 4 dígitos, avatar (preset), permissões.
 */

import { prisma } from '../db.js';
import {
  AVATARES_USUARIO,
  AVATAR_USUARIO_LADO_PX,
  normalizarAvatarUsuario,
} from '../util/avatar-usuario.js';
import {
  catalogoPermissoesApi,
  defaultsOperador,
  permissoesParaJson,
  permissoesParaLista,
} from '../util/permissoes.js';
import { hashSenha, verificarSenha } from '../util/senha.js';
import { erroHttp, pegarCampos } from '../util/singleton.js';

export function serializarUsuario(u) {
  if (!u) return null;
  const { senhaHash: _, permissoes: rawPerm, ...resto } = u;
  return {
    ...resto,
    permissoes: permissoesParaLista(rawPerm),
  };
}

/** Lista de avatares + tamanho (front usa no picker). */
export function listarAvataresUsuario() {
  return {
    ladoPx: AVATAR_USUARIO_LADO_PX,
    proporcao: '1:1',
    avatares: AVATARES_USUARIO.map(({ imageUrl, sexo, label }) => ({
      imageUrl,
      sexo,
      label,
    })),
  };
}

export function listarCatalogoPermissoes() {
  return catalogoPermissoesApi();
}

function limparLogin(login) {
  const l = String(login ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  if (l.length < 2) throw erroHttp(400, 'Nome de usuário deve ter pelo menos 2 caracteres');
  if (!/^[a-z0-9._-]+$/.test(l)) {
    throw erroHttp(400, 'Nome de usuário: use letras, números, . _ -');
  }
  return l;
}

function limparNome(nome) {
  const n = String(nome ?? '').trim();
  if (n.length < 2) throw erroHttp(400, 'Nome deve ter pelo menos 2 caracteres');
  return n;
}

export async function listarUsuarios({ todas = false } = {}) {
  const lista = await prisma.usuario.findMany({
    where: todas ? {} : { status: true },
    orderBy: [{ nome: 'asc' }, { id: 'asc' }],
  });
  return lista.map(serializarUsuario);
}

export async function buscarUsuario(id) {
  const u = await prisma.usuario.findUnique({ where: { id } });
  return serializarUsuario(u);
}

/**
 * Login da equipe: nome de usuário + senha 4 dígitos.
 * Body: `{ login, senha }`
 */
export async function autenticarUsuario(body = {}) {
  let login;
  try {
    login = limparLogin(body.login);
  } catch {
    throw erroHttp(401, 'Usuário ou senha inválidos');
  }
  const senha = String(body.senha ?? '');

  const u = await prisma.usuario.findUnique({ where: { login } });
  if (!u || !u.status || !verificarSenha(senha, u.senhaHash)) {
    throw erroHttp(401, 'Usuário ou senha inválidos');
  }
  return serializarUsuario(u);
}

export async function criarUsuario(body = {}) {
  const nome = limparNome(body.nome);
  const login = limparLogin(body.login);
  const senha = body.senha;
  let imageUrl;
  try {
    imageUrl = normalizarAvatarUsuario(body.imageUrl);
  } catch (err) {
    throw erroHttp(err.status || 400, err.message);
  }

  const existe = await prisma.usuario.findUnique({ where: { login } });
  if (existe) throw erroHttp(409, `Nome de usuário "${login}" já está em uso`);

  let senhaHash;
  try {
    senhaHash = hashSenha(senha);
  } catch (err) {
    throw erroHttp(err.status || 400, err.message);
  }

  const permissoes = permissoesParaJson(
    body.permissoes ?? defaultsOperador(),
    { fallbackOperador: true },
  );

  const criado = await prisma.usuario.create({
    data: {
      nome,
      login,
      senhaHash,
      imageUrl,
      status: true,
      permissoes,
    },
  });
  return serializarUsuario(criado);
}

export async function atualizarUsuario(id, body = {}) {
  const atual = await prisma.usuario.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Usuário não encontrado');

  const data = pegarCampos(body, ['nome', 'login', 'status', 'imageUrl']);

  if (data.nome !== undefined) data.nome = limparNome(data.nome);
  if (data.login !== undefined) {
    data.login = limparLogin(data.login);
    if (data.login !== atual.login) {
      const conflito = await prisma.usuario.findUnique({
        where: { login: data.login },
      });
      if (conflito) {
        throw erroHttp(409, `Nome de usuário "${data.login}" já está em uso`);
      }
    }
  }
  if (data.status !== undefined) data.status = Boolean(data.status);
  if (body.imageUrl !== undefined) {
    try {
      data.imageUrl = normalizarAvatarUsuario(body.imageUrl);
    } catch (err) {
      throw erroHttp(err.status || 400, err.message);
    }
  }

  if (body.senha !== undefined && body.senha !== null && body.senha !== '') {
    try {
      data.senhaHash = hashSenha(body.senha);
    } catch (err) {
      throw erroHttp(err.status || 400, err.message);
    }
  }

  if (body.permissoes !== undefined) {
    data.permissoes = permissoesParaJson(body.permissoes, {
      fallbackOperador: false,
    });
  }

  const atualizado = await prisma.usuario.update({ where: { id }, data });
  return serializarUsuario(atualizado);
}

export async function desativarUsuario(id) {
  const atual = await prisma.usuario.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Usuário não encontrado');
  const atualizado = await prisma.usuario.update({
    where: { id },
    data: { status: false },
  });
  return serializarUsuario(atualizado);
}

/** Usuários com permissoes vazias → Operador (backfill). */
export async function garantirPermissoesPadrao() {
  const lista = await prisma.usuario.findMany({
    select: { id: true, permissoes: true },
  });
  const jsonOp = permissoesParaJson(defaultsOperador());
  for (const u of lista) {
    let vazio = true;
    try {
      const p = JSON.parse(u.permissoes || '{}');
      vazio =
        !p ||
        (typeof p === 'object' &&
          !Array.isArray(p) &&
          Object.keys(p).length === 0) ||
        (Array.isArray(p) && p.length === 0);
    } catch {
      vazio = true;
    }
    if (vazio) {
      await prisma.usuario.update({
        where: { id: u.id },
        data: { permissoes: jsonOp },
      });
    }
  }
}
