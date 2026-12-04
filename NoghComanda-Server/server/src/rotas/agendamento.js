import { Router } from 'express';
import {
  obterAgendamento,
  atualizarAgendamento,
} from '../servicos/agendamento.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await obterAgendamento());
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    res.json(await atualizarAgendamento(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
