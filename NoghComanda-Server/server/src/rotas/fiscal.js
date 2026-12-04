/**
 * Configuração fiscal — `/api/fiscal`
 *   GET /   obter
 *   PUT /   atualizar
 */

import { Router } from 'express';
import { obterFiscal, atualizarFiscal } from '../servicos/fiscal.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterFiscal());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarFiscal(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
