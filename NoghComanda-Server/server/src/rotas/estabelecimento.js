import { Router } from 'express';
import {
  obterEstabelecimento,
  atualizarEstabelecimento,
} from '../servicos/estabelecimento.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterEstabelecimento());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarEstabelecimento(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
