/**
 * /api/modelo-nota — layout da nota NÃO fiscal (singleton)
 */

import { Router } from 'express';
import {
  obterModeloNota,
  atualizarModeloNota,
} from '../servicos/modelo-nota.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterModeloNota());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarModeloNota(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
