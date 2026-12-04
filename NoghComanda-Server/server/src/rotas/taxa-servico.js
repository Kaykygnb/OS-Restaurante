import { Router } from 'express';
import {
  obterTaxaServico,
  atualizarTaxaServico,
} from '../servicos/taxa-servico.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterTaxaServico());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarTaxaServico(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
