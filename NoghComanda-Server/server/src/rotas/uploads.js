/**
 * Rotas de foto de produto.
 *
 *   GET  /api/uploads/especificacoes  → contrato (640×640, 1:1, WebP…)
 *   GET  /api/uploads                 → lista fotos já enviadas
 *   POST /api/uploads                 → body `{ imagem: "data:image/webp;base64,..." }`
 *   GET  /api/uploads/:nome           → serve o arquivo (image/webp)
 *
 * O POST grava em disco e devolve `{ imageUrl: "/uploads/uuid.webp" }`.
 * Guarde esse valor em `produto.imageUrl`. No front, resolva com
 * `urlFotoProduto(imageUrl)` → `http://host:porta/api/uploads/uuid.webp`.
 */

import { Router } from 'express';
import {
  salvarFotoProduto,
  lerFotoProduto,
  listarFotosProduto,
  especificacoesFoto,
} from '../servicos/imagens.js';
import { FOTO_PRODUTO } from '../util/imagem-produto.js';

import {
  ACL_CATALOGO_EDITAR,
  ACL_CATALOGO_LER,
} from '../middlewares/acl.js';

const router = Router();

router.get('/especificacoes', ACL_CATALOGO_LER, (_req, res) => {
  res.json(especificacoesFoto());
});

// Lista precisa vir antes de `/:nome` para não ser capturada como nome.
router.get('/', ACL_CATALOGO_LER, async (_req, res, next) => {
  try {
    const fotos = await listarFotosProduto();
    res.json(fotos);
  } catch (err) {
    next(err);
  }
});

router.post('/', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const resultado = await salvarFotoProduto(req.body?.imagem);
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
});

// Público (sem ACL): usado em <img src> sem header Authorization.
router.get('/:nome', async (req, res, next) => {
  try {
    const arquivo = await lerFotoProduto(req.params.nome);
    if (!arquivo) {
      return res.status(404).json({ erro: 'Imagem não encontrada' });
    }

    res
      .type(FOTO_PRODUTO.formato)
      .set('Cache-Control', 'public, max-age=31536000, immutable')
      .send(arquivo);
  } catch (err) {
    next(err);
  }
});

export default router;
