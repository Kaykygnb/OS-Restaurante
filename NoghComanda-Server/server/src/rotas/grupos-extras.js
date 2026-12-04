/**
 * Rotas — `/api/grupos-extras`
 *
 *   GET    /?tipo=ADICIONAL|COMPLEMENTO&todas=1&categoriaId=
 *   GET    /:id
 *   POST   /
 *   PUT    /:id
 *   DELETE /:id           body opcional { moverParaId }
 */

import { Router } from 'express';
import {
  listarGruposExtras,
  buscarGrupoExtraPorId,
  criarGrupoExtra,
  atualizarGrupoExtra,
  desativarGrupoExtra,
} from '../servicos/grupos-extras.js';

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
    const grupos = await listarGruposExtras({
      tipo: req.query.tipo,
      todas: req.query.todas === '1',
      categoriaId: req.query.categoriaId,
    });
    res.json(grupos);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', ACL_CATALOGO_LER, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const grupo = await buscarGrupoExtraPorId(id);
    if (!grupo) return res.status(404).json({ erro: 'Grupo não encontrado' });
    res.json(grupo);
  } catch (err) {
    next(err);
  }
});

router.post('/', ACL_CATALOGO_CRIAR, async (req, res, next) => {
  try {
    const grupo = await criarGrupoExtra(req.body ?? {});
    res.status(201).json(grupo);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', ACL_CATALOGO_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const grupo = await atualizarGrupoExtra(id, req.body ?? {});
    res.json(grupo);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', ACL_CATALOGO_EXCLUIR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const grupo = await desativarGrupoExtra(id, req.body ?? {});
    res.json(grupo);
  } catch (err) {
    next(err);
  }
});

export default router;
