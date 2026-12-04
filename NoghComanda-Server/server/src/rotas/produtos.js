/**
 * Rotas HTTP de produtos — `/api/produtos`
 *
 * Endpoints:
 *   GET    /                         lista (?todas=1&categoriaId=)
 *   GET    /:id                      detalhe (+ tamanhos)
 *   POST   /                         cria produto + tamanhos
 *   PUT    /:id                      atualiza produto
 *   DELETE /:id                      soft-delete (status=false + .__del.{id})
 *
 *   GET    /:id/tamanhos             lista tamanhos do produto
 *   POST   /:id/tamanhos             adiciona tamanho
 *   PUT    /:id/tamanhos/:tamanhoId  atualiza tamanho
 *   DELETE /:id/tamanhos/:tamanhoId  soft-delete tamanho
 */

import { Router } from 'express';
import {
  listarProdutos,
  buscarProdutoPorId,
  criarProduto,
  atualizarProduto,
  desativarProduto,
} from '../servicos/produtos.js';
import {
  listarTamanhosDoProduto,
  criarTamanho,
  atualizarTamanho,
  desativarTamanho,
} from '../servicos/tamanhos.js';
import {
  ACL_CATALOGO_CRIAR,
  ACL_CATALOGO_EDITAR,
  ACL_CATALOGO_EXCLUIR,
  ACL_CATALOGO_LER,
} from '../middlewares/acl.js';

const router = Router();

function lerId(valor, res, rotulo = 'ID') {
  const id = Number(valor);
  if (!Number.isFinite(id)) {
    res.status(400).json({ erro: `${rotulo} inválido` });
    return null;
  }
  return id;
}

// ─── Produtos ────────────────────────────────────────────────────

// GET /api/produtos?todas=1&categoriaId=1
router.get('/', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const todas = req.query.todas === '1';
    const categoriaId =
      req.query.categoriaId !== undefined ? req.query.categoriaId : undefined;
    const produtos = await listarProdutos({ todas, categoriaId });
    res.json(produtos);
  } catch (err) {
    next(err);
  }
});

// GET /api/produtos/:id
router.get('/:id', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;

    const produto = await buscarProdutoPorId(id);
    if (!produto) {
      return res.status(404).json({ erro: 'Produto não encontrado' });
    }
    res.json(produto);
  } catch (err) {
    next(err);
  }
});

// POST /api/produtos
router.post('/', ACL_CATALOGO_CRIAR, async (req, res, next) => {
  try {
    const produto = await criarProduto(req.body ?? {});
    res.status(201).json(produto);
  } catch (err) {
    next(err);
  }
});

// PUT /api/produtos/:id
router.put('/:id', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;

    const produto = await atualizarProduto(id, req.body ?? {});
    res.json(produto);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/produtos/:id
router.delete('/:id', ACL_CATALOGO_EXCLUIR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;

    const produto = await desativarProduto(id);
    res.json(produto);
  } catch (err) {
    next(err);
  }
});

// ─── Tamanhos (aninhados no produto) ─────────────────────────────

// GET /api/produtos/:id/tamanhos?todas=1
router.get('/:id/tamanhos', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do produto');
    if (id == null) return;

    const todas = req.query.todas === '1';
    const tamanhos = await listarTamanhosDoProduto(id, { todas });
    res.json(tamanhos);
  } catch (err) {
    next(err);
  }
});

// POST /api/produtos/:id/tamanhos
router.post('/:id/tamanhos', ACL_CATALOGO_CRIAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do produto');
    if (id == null) return;

    const tamanho = await criarTamanho(id, req.body ?? {});
    res.status(201).json(tamanho);
  } catch (err) {
    next(err);
  }
});

// PUT /api/produtos/:id/tamanhos/:tamanhoId
router.put('/:id/tamanhos/:tamanhoId', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do produto');
    if (id == null) return;
    const tamanhoId = lerId(req.params.tamanhoId, res, 'ID do tamanho');
    if (tamanhoId == null) return;

    const tamanho = await atualizarTamanho(id, tamanhoId, req.body ?? {});
    res.json(tamanho);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/produtos/:id/tamanhos/:tamanhoId
router.delete(
  '/:id/tamanhos/:tamanhoId',
  ACL_CATALOGO_EXCLUIR,
  async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do produto');
    if (id == null) return;
    const tamanhoId = lerId(req.params.tamanhoId, res, 'ID do tamanho');
    if (tamanhoId == null) return;

    const tamanho = await desativarTamanho(id, tamanhoId);
    res.json(tamanho);
  } catch (err) {
    next(err);
  }
});

export default router;
