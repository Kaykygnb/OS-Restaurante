/**
 * Agregador das rotas da API (`/api/...`).
 * Montado em `server.js` sob o prefixo `/api`.
 */
import { Router } from 'express';
import categorias from './categorias.js';
import produtos from './produtos.js';
import uploads from './uploads.js';
import gruposExtras from './grupos-extras.js';
import extras from './extras.js';

const router = Router();

// /api/categorias → CRUD de categorias do cardápio
router.use('/categorias', categorias);
// /api/produtos → CRUD de produtos + tamanhos aninhados
router.use('/produtos', produtos);
// /api/uploads → foto do produto (POST data URL WebP + GET arquivo)
router.use('/uploads', uploads);
// /api/grupos-extras → grupos ADICIONAL | COMPLEMENTO
router.use('/grupos-extras', gruposExtras);
// /api/extras → itens do grupo + tamanhos
router.use('/extras', extras);

export default router;
