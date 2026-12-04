import { Router } from 'express';
import {
  listarMesas,
  criarMesa,
  atualizarMesa,
  desativarMesa,
  definirQuantidadeMesas,
} from '../servicos/mesas.js';

const router = Router();

function lerId(valor, res) {
  const id = Number(valor);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: 'ID inválido' });
    return null;
  }
  return id;
}

router.get('/', async (req, res, next) => {
  try {
    res.json(await listarMesas({ todas: req.query.todas === '1' }));
  } catch (err) {
    next(err);
  }
});

/** Define quantas mesas ativas (1..N). */
router.put('/quantidade', async (req, res, next) => {
  try {
    res.json(await definirQuantidadeMesas(req.body?.quantidade));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    res.status(201).json(await criarMesa(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await atualizarMesa(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await desativarMesa(id));
  } catch (err) {
    next(err);
  }
});

export default router;
