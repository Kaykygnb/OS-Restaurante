/**
 * Sessões/turnos de caixa — `/api/caixa-sessoes`
 *
 *   GET  /                         lista (?status=ABERTO&caixaId=&usuarioId=)
 *   GET  /turno/:usuarioId         turno aberto do operador (ou 404)
 *   GET  /:id                      detalhe (?cego=1 omite esperados)
 *   POST /:id/movimentos           sangria/suprimento/despesa
 *   POST /:id/fechar               conferência cega + fecha
 */

import { Router } from 'express';
import {
  listarSessoes,
  buscarSessao,
  buscarTurnoDoUsuario,
  registrarMovimento,
  fecharSessao,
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

function podeVerSessao(req, sessao) {
  if (!sessao) return false;
  if (podeVerTodosCaixas(req)) return true;
  if (ehUsuario(req) && sessao.abertoPorUsuarioId === req.auth.id) return true;
  return false;
}

router.get('/', async (req, res, next) => {
  try {
    const filtros = {
      status: req.query.status,
      caixaId: req.query.caixaId,
      usuarioId: req.query.usuarioId,
      limite: req.query.limite,
    };

    if (!podeVerTodosCaixas(req)) {
      if (!ehUsuario(req)) {
        return next(erroHttp(403, 'Sem permissão'));
      }
      filtros.usuarioId = req.auth.id;
    }

    res.json(await listarSessoes(filtros));
  } catch (err) {
    next(err);
  }
});

router.get('/turno/:usuarioId', async (req, res, next) => {
  try {
    const id = lerId(req.params.usuarioId, res, 'usuarioId');
    if (id == null) return;

    if (
      ehUsuario(req) &&
      id !== req.auth.id &&
      !podeVerTodosCaixas(req)
    ) {
      return next(erroHttp(403, 'Sem permissão para ver turno de outro'));
    }

    const sessao = await buscarTurnoDoUsuario(id);
    if (!sessao) {
      return res.status(404).json({ erro: 'Operador sem turno aberto' });
    }
    res.json(sessao);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const sessao = await buscarSessao(id, { cego: req.query.cego === '1' });
    if (!sessao) {
      return res.status(404).json({ erro: 'Sessão de caixa não encontrada' });
    }
    if (!podeVerSessao(req, sessao)) {
      return next(erroHttp(403, 'Sem permissão para ver esta sessão'));
    }
    res.json(sessao);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/movimentos', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const sessao = await buscarSessao(id);
    if (!sessao) {
      return res.status(404).json({ erro: 'Sessão de caixa não encontrada' });
    }

    const body = { ...(req.body ?? {}) };

    if (ehUsuario(req)) {
      if (!usuarioPode(req, 'caixa.movimentos')) {
        return next(erroHttp(403, 'Sem permissão para movimentos de caixa'));
      }
      if (sessao.abertoPorUsuarioId !== req.auth.id && !podeVerTodosCaixas(req)) {
        return next(erroHttp(403, 'Turno de outro operador'));
      }
      body.usuarioId = req.auth.id;
    } else if (!ehConta(req)) {
      return next(erroHttp(403, 'Sem permissão'));
    }

    res.status(201).json(await registrarMovimento(id, body));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/fechar', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const sessao = await buscarSessao(id);
    if (!sessao) {
      return res.status(404).json({ erro: 'Sessão de caixa não encontrada' });
    }

    const body = { ...(req.body ?? {}) };

    if (ehUsuario(req)) {
      const proprio = sessao.abertoPorUsuarioId === req.auth.id;
      const forcar = usuarioPode(req, 'caixa.fechar_forcado');
      if (proprio) {
        if (!usuarioPode(req, 'caixa.fechar') && !forcar) {
          return next(erroHttp(403, 'Sem permissão para fechar caixa'));
        }
      } else if (!forcar && !podeVerTodosCaixas(req)) {
        return next(erroHttp(403, 'Sem permissão para fechar turno alheio'));
      }
      body.usuarioId = req.auth.id;
    } else if (!ehConta(req)) {
      return next(erroHttp(403, 'Sem permissão'));
    }

    res.json(await fecharSessao(id, body));
  } catch (err) {
    next(err);
  }
});

export default router;
