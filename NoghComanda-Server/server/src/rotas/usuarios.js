/**
 * /api/usuarios
 *
 *   GET    /avatares
 *   GET    /permissoes
 *   POST   /login     (público) → { ...usuario, token }
 *   PUT    /me        (operador: nome/senha/avatar)
 *   GET    /
 *   POST   /
 *   GET    /:id
 *   PUT    /:id
 *   DELETE /:id
 */

import { Router } from 'express';
import {
  listarAvataresUsuario,
  listarCatalogoPermissoes,
  listarUsuarios,
  buscarUsuario,
  autenticarUsuario,
  criarUsuario,
  atualizarUsuario,
  desativarUsuario,
} from '../servicos/usuarios.js';
import { tokenDoUsuario } from '../util/token.js';
import {
  ehConta,
  ehUsuario,
  usuarioPode,
} from '../middlewares/auth.js';

const router = Router();

function lerId(valor, res) {
  const id = Number(valor);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: 'ID inválido' });
    return null;
  }
  return id;
}

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

router.get('/avatares', (_req, res) => {
  res.json(listarAvataresUsuario());
});

router.get('/permissoes', (_req, res) => {
  res.json(listarCatalogoPermissoes());
});

router.post('/login', async (req, res, next) => {
  try {
    const usuario = await autenticarUsuario(req.body ?? {});
    const token = tokenDoUsuario(usuario);
    res.json({ ...usuario, token, papel: 'usuario' });
  } catch (err) {
    next(err);
  }
});

/** Perfil do operador autenticado — não altera permissões/status/login. */
router.put('/me', async (req, res, next) => {
  try {
    if (!ehUsuario(req)) {
      return next(erroHttp(403, 'Apenas operador autenticado'));
    }
    const body = { ...(req.body ?? {}) };
    delete body.permissoes;
    delete body.status;
    delete body.login;
    const atualizado = await atualizarUsuario(req.auth.id, body);
    res.json(atualizado);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    if (!ehConta(req) && !usuarioPode(req, 'usuarios.ver')) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    res.json(await listarUsuarios({ todas: req.query.todas === '1' }));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!ehConta(req) && !usuarioPode(req, 'usuarios.criar')) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    res.status(201).json(await criarUsuario(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    if (
      ehUsuario(req) &&
      id !== req.auth.id &&
      !usuarioPode(req, 'usuarios.ver')
    ) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    const u = await buscarUsuario(id);
    if (!u) return res.status(404).json({ erro: 'Usuário não encontrado' });
    res.json(u);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const body = { ...(req.body ?? {}) };

    if (ehUsuario(req)) {
      if (id === req.auth.id) {
        if (!usuarioPode(req, 'usuarios.editar')) {
          delete body.permissoes;
          delete body.status;
          delete body.login;
        }
      } else if (!usuarioPode(req, 'usuarios.editar')) {
        return next(erroHttp(403, 'Sem permissão'));
      }
    } else if (!ehConta(req)) {
      return next(erroHttp(403, 'Sem permissão'));
    }

    res.json(await atualizarUsuario(id, body));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    if (!ehConta(req) && !usuarioPode(req, 'usuarios.excluir')) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    res.json(await desativarUsuario(id));
  } catch (err) {
    next(err);
  }
});

export default router;
