/**
 * Terminais de caixa — `/api/caixas`
 *
 *   GET  /                 lista (?todas=1) — operador: livres + próprio turno
 *   POST /                 cria { nome, ordem? } — admin
 *   PUT  /:id              atualiza — admin
 *   POST /:id/abrir        abre sessão { usuarioId, fundoAberturaCentavos }
 */

import { Router } from 'express';
import {
  listarCaixas,
  criarCaixa,
  atualizarCaixa,
  abrirSessao,
} from '../servicos/caixas.js';
import {
  ehConta,
  ehUsuario,
  podeVerTodosCaixas,
  usuarioPode,
} from '../middlewares/auth.js';

const router = Router();

function lerId(valor, res, rotulo = 'ID') {
  const id = Number(valor);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: `${rotulo} inválido` });
    return null;
  }
  return id;
}

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

router.get('/', async (req, res, next) => {
  try {
    const lista = await listarCaixas({ todas: req.query.todas === '1' });
    if (podeVerTodosCaixas(req)) {
      return res.json(lista);
    }
    if (!ehUsuario(req)) {
      return next(erroHttp(403, 'Sem permissão'));
    }
    const uid = req.auth.id;
    res.json(
      lista.filter((c) => {
        if (!c.sessaoAberta) return true;
        return c.sessaoAberta.abertoPorUsuarioId === uid;
      }),
    );
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!podeVerTodosCaixas(req)) {
      return next(erroHttp(403, 'Sem permissão para criar terminal'));
    }
    res.status(201).json(await criarCaixa(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!podeVerTodosCaixas(req)) {
      return next(erroHttp(403, 'Sem permissão para editar terminal'));
    }
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await atualizarCaixa(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/abrir', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const body = { ...(req.body ?? {}) };

    if (ehUsuario(req)) {
      if (!usuarioPode(req, 'caixa.abrir')) {
        return next(erroHttp(403, 'Sem permissão para abrir caixa'));
      }
      body.usuarioId = req.auth.id;
    } else if (!ehConta(req)) {
      return next(erroHttp(403, 'Sem permissão'));
    }

    res.status(201).json(await abrirSessao(id, body));
  } catch (err) {
    next(err);
  }
});

export default router;
