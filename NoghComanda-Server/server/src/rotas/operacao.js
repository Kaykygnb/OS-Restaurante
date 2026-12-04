import { Router } from 'express';
import { obterOperacao, atualizarOperacao } from '../servicos/operacao.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterOperacao());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarOperacao(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
