/**
 * /api/conta
 *
 *   POST /login  (público) → { ...conta, token }
 *   GET  /me     (auth conta)
 */

import { Router } from 'express';
import { autenticarConta, buscarConta } from '../servicos/conta.js';
import { tokenDaConta } from '../util/token.js';
import { ehConta } from '../middlewares/auth.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const conta = await autenticarConta(req.body ?? {});
    const token = tokenDaConta(conta);
    res.json({ ...conta, token, papel: 'conta' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    if (!ehConta(req)) {
      return res.status(403).json({ erro: 'Apenas a conta administrativa' });
    }
    const c = await buscarConta(req.auth.id);
    if (!c) return res.status(404).json({ erro: 'Conta não encontrada' });
    res.json(c);
  } catch (err) {
    next(err);
  }
});

export default router;
