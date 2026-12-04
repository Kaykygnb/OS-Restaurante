import { Router } from 'express';
import {
  listarFormasPagamento,
  atualizarFormaPagamento,
} from '../servicos/formas-pagamento.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    res.json(await listarFormasPagamento({ todas: req.query.todas === '1' }));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ erro: 'ID inválido' });
    }
    res.json(await atualizarFormaPagamento(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

export default router;
