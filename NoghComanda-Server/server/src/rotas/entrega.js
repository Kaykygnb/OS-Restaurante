/**
 * /api/entrega — config de frete + faixas
 *
 *   GET  /
 *   PUT  /
 *   GET  /faixas?todas=1
 *   PUT  /faixas   body: [{ ateMetros, taxaCentavos }, ...]
 */

import { Router } from 'express';
import {
  obterConfigEntrega,
  atualizarConfigEntrega,
  listarFaixasEntrega,
  substituirFaixasEntrega,
} from '../servicos/entrega.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterConfigEntrega());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarConfigEntrega(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.get('/faixas', async (req, res, next) => {
  try {
    res.json(await listarFaixasEntrega({ todas: req.query.todas === '1' }));
  } catch (err) {
    next(err);
  }
});

router.put('/faixas', async (req, res, next) => {
  try {
    const faixas = Array.isArray(req.body) ? req.body : req.body?.faixas;
    res.json(await substituirFaixasEntrega(faixas));
  } catch (err) {
    next(err);
  }
});

export default router;
