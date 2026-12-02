/**
 * Rotas HTTP de categorias — `/api/categorias`
 *
 * Só faz parse/validação superficial de entrada e delega as regras
 * para `src/servicos/categorias.js`. Erros com `.status` caem no
 * middleware global (`src/middlewares/erros.js`).
 *
 * Endpoints:
 *   GET    /              lista (query `todas=1` inclui pausadas)
 *   GET    /:id           detalhe
 *   POST   /              cria (body: { nome, ordem? })
 *   PUT    /:id           atualiza (body: { nome?, ordem?, status? })
 *   DELETE /:id           soft-delete (libera o nome)
 */

import { Router } from 'express';
import {
  listarCategorias,
  buscarCategoriaPorId,
  criarCategoria,
  atualizarCategoria,
  desativarCategoria,
} from '../servicos/categorias.js';

const router = Router();

/** Converte `:id` da URL em número finito, ou responde 400. */
function lerIdParam(req, res) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: 'ID inválido' });
    return null;
  }
  return id;
}

// GET /api/categorias?todas=1
router.get('/', async (req, res, next) => {
  try {
    const todas = req.query.todas === '1';
    const categorias = await listarCategorias({ todas });
    res.json(categorias);
  } catch (err) {
    next(err);
  }
});

// GET /api/categorias/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = lerIdParam(req, res);
    if (id == null) return;

    const categoria = await buscarCategoriaPorId(id);
    if (!categoria) {
      return res.status(404).json({ erro: 'Categoria não encontrada' });
    }

    res.json(categoria);
  } catch (err) {
    next(err);
  }
});

// POST /api/categorias
router.post('/', async (req, res, next) => {
  try {
    const { nome, ordem } = req.body ?? {};
    if (!nome?.trim()) {
      return res.status(400).json({ erro: 'Informe o nome' });
    }

    const categoria = await criarCategoria({ nome, ordem });
    res.status(201).json(categoria);
  } catch (err) {
    next(err);
  }
});

// PUT /api/categorias/:id  — rename, pausa/despausa ou reordenação
router.put('/:id', async (req, res, next) => {
  try {
    const id = lerIdParam(req, res);
    if (id == null) return;

    const categoria = await atualizarCategoria(id, req.body ?? {});
    res.json(categoria);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/categorias/:id  — soft-delete (status=false + rename __del.)
router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerIdParam(req, res);
    if (id == null) return;

    const categoria = await desativarCategoria(id);
    res.json(categoria);
  } catch (err) {
    next(err);
  }
});

export default router;
