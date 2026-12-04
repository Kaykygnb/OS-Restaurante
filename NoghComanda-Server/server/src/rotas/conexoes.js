/**
 * /api/conexoes
 *
 *   GET  /     status (IPs locais + porta)
 *   PUT  /     altera porta { porta }
 */

import { Router } from 'express';
import { alterarPorta, statusConexoes } from '../servicos/conexoes.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(statusConexoes());
});

router.put('/', async (req, res, next) => {
  try {
    const status = await alterarPorta(req.body?.porta);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

export default router;
