/**
 * /api/documentos-impressao
 *
 *   GET  /
 *   PUT  /:tipo   ex.: /PEDIDO_MESA
 */

import { Router } from 'express';
import {
  listarDocumentosImpressao,
  atualizarDocumentoImpressao,
} from '../servicos/documentos-impressao.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    res.json(await listarDocumentosImpressao());
  } catch (err) {
    next(err);
  }
});

router.put('/:tipo', async (req, res, next) => {
  try {
    res.json(
      await atualizarDocumentoImpressao(req.params.tipo, req.body ?? {}),
    );
  } catch (err) {
    next(err);
  }
});

export default router;
