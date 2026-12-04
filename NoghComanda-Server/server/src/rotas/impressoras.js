/**
 * /api/impressoras
 *
 *   GET    /
 *   GET    /sistema             lista spooler Win/Linux/Mac (antes do :id)
 *   POST   /
 *   GET    /:id
 *   PUT    /:id
 *   DELETE /:id                 soft (status=false)
 *   PUT    /:id/categorias      produção por categoria
 *   POST   /:id/teste           testa conexão
 */

import { Router } from 'express';
import {
  listarImpressoras,
  buscarImpressora,
  criarImpressora,
  atualizarImpressora,
  desativarImpressora,
  definirCategoriasImpressora,
  testarImpressora,
} from '../servicos/impressoras.js';
import { descobrirImpressorasSistema } from '../impressao/sistema.js';

const router = Router();

function lerId(valor, res) {
  const id = Number(valor);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: 'ID inválido' });
    return null;
  }
  return id;
}

router.get('/', async (req, res, next) => {
  try {
    res.json(await listarImpressoras({ todas: req.query.todas === '1' }));
  } catch (err) {
    next(err);
  }
});

/** Impressoras instaladas no SO onde o Node roda. */
router.get('/sistema', async (_req, res, next) => {
  try {
    res.json(await descobrirImpressorasSistema());
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    res.status(201).json(await criarImpressora(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const imp = await buscarImpressora(id);
    if (!imp) return res.status(404).json({ erro: 'Impressora não encontrada' });
    res.json(imp);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await atualizarImpressora(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await desativarImpressora(id));
  } catch (err) {
    next(err);
  }
});

router.put('/:id/categorias', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const categoriaIds = Array.isArray(req.body)
      ? req.body
      : req.body?.categoriaIds;
    res.json(await definirCategoriasImpressora(id, categoriaIds));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/teste', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const resultado = await testarImpressora(id);
    res.status(resultado.ok ? 200 : 502).json(resultado);
  } catch (err) {
    next(err);
  }
});

export default router;
