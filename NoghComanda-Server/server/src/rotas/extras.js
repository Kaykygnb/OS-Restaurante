/**
 * Rotas — `/api/extras` (itens de adicional/complemento + tamanhos)
 *
 *   GET    /?grupoExtraId=&todas=1
 *   GET    /:id
 *   POST   /                         cria item + tamanhos
 *   PUT    /:id
 *   DELETE /:id
 *
 *   POST   /:id/tamanhos
 *   PUT    /:id/tamanhos/:tamanhoId
 *   DELETE /:id/tamanhos/:tamanhoId
 */

import { Router } from 'express';
import {
  listarExtras,
  buscarExtraPorId,
  criarExtra,
  atualizarExtra,
  desativarExtra,
  criarTamanhoExtra,
  atualizarTamanhoExtra,
  desativarTamanhoExtra,
} from '../servicos/extras.js';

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

router.get('/', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const lista = await listarExtras({
      grupoExtraId: req.query.grupoExtraId,
      todas: req.query.todas === '1',
    });
    res.json(lista);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const extra = await buscarExtraPorId(id);
    if (!extra) return res.status(404).json({ erro: 'Extra não encontrado' });
    res.json(extra);
  } catch (err) {
    next(err);
  }
});

router.post('/', ACL_CATALOGO_CRIAR, async (req, res, next) => {
  try {
    const extra = await criarExtra(req.body ?? {});
    res.status(201).json(extra);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const extra = await atualizarExtra(id, req.body ?? {});
    res.json(extra);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', ACL_CATALOGO_EXCLUIR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const extra = await desativarExtra(id);
    res.json(extra);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/tamanhos', ACL_CATALOGO_CRIAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do extra');
    if (id == null) return;
    const tamanho = await criarTamanhoExtra(id, req.body ?? {});
    res.status(201).json(tamanho);
  } catch (err) {
    next(err);
  }
});

router.put('/:id/tamanhos/:tamanhoId', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do extra');
    if (id == null) return;
    const tamanhoId = lerId(req.params.tamanhoId, res, 'ID do tamanho');
    if (tamanhoId == null) return;
    const tamanho = await atualizarTamanhoExtra(id, tamanhoId, req.body ?? {});
    res.json(tamanho);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/tamanhos/:tamanhoId', ACL_CATALOGO_EXCLUIR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res, 'ID do extra');
    if (id == null) return;
    const tamanhoId = lerId(req.params.tamanhoId, res, 'ID do tamanho');
    if (tamanhoId == null) return;
    const tamanho = await desativarTamanhoExtra(id, tamanhoId);
    res.json(tamanho);
  } catch (err) {
    next(err);
  }
});

export default router;
