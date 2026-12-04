/**
 * /api/vendas — ACL por permissão fina (conta = full).
 */

import { Router } from 'express';
import {
  listarVendas,
  buscarVenda,
  abrirVenda,
  atualizarVenda,
  enviarPedido,
  atualizarStatusPedido,
  cancelarItem,
  registrarPagamento,
  estornarPagamento,
  fecharVenda,
  cancelarVenda,
} from '../servicos/vendas.js';
import {
  ACL_VENDAS_ABRIR,
  ACL_VENDAS_CANCELAR,
  ACL_VENDAS_CANCELAR_ITEM,
  ACL_VENDAS_EDITAR,
  ACL_VENDAS_ESTORNAR,
  ACL_VENDAS_LER,
  ACL_VENDAS_PAGAR,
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

router.get('/', ACL_VENDAS_LER, async (req, res, next) => {
  try {
    res.json(
      await listarVendas({
        status: req.query.status,
        tipo: req.query.tipo,
        todas: req.query.todas === '1',
      }),
    );
  } catch (err) {
    next(err);
  }
});

router.post('/', ACL_VENDAS_ABRIR, async (req, res, next) => {
  try {
    res.status(201).json(await abrirVenda(req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', ACL_VENDAS_LER, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const venda = await buscarVenda(id);
    if (!venda) return res.status(404).json({ erro: 'Venda não encontrada' });
    res.json(venda);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', ACL_VENDAS_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await atualizarVenda(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/pedidos', ACL_VENDAS_EDITAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    const resultado = await enviarPedido(id, req.body ?? {});
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
});

router.put(
  '/:id/pedidos/:pedidoId/status',
  ACL_VENDAS_EDITAR,
  async (req, res, next) => {
    try {
      const id = lerId(req.params.id, res);
      if (id == null) return;
      const pedidoId = lerId(req.params.pedidoId, res, 'pedidoId');
      if (pedidoId == null) return;
      res.json(await atualizarStatusPedido(id, pedidoId, req.body?.status));
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/:id/pedidos/:pedidoId/itens/:itemId/cancelar',
  ACL_VENDAS_CANCELAR_ITEM,
  async (req, res, next) => {
    try {
      const id = lerId(req.params.id, res);
      if (id == null) return;
      const pedidoId = lerId(req.params.pedidoId, res, 'pedidoId');
      if (pedidoId == null) return;
      const itemId = lerId(req.params.itemId, res, 'itemId');
      if (itemId == null) return;
      res.json(
        await cancelarItem(
          id,
          pedidoId,
          itemId,
          req.body?.motivo,
          req.body?.estoqueAcao,
        ),
      );
    } catch (err) {
      next(err);
    }
  },
);

router.post('/:id/pagamentos', ACL_VENDAS_PAGAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.status(201).json(await registrarPagamento(id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/pagamentos/:pagamentoId/estornar',
  ACL_VENDAS_ESTORNAR,
  async (req, res, next) => {
    try {
      const id = lerId(req.params.id, res);
      if (id == null) return;
      const pagamentoId = lerId(req.params.pagamentoId, res, 'pagamentoId');
      if (pagamentoId == null) return;
      res.json(await estornarPagamento(id, pagamentoId, req.body ?? {}));
    } catch (err) {
      next(err);
    }
  },
);

router.post('/:id/fechar', ACL_VENDAS_PAGAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await fecharVenda(id));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancelar', ACL_VENDAS_CANCELAR, async (req, res, next) => {
  try {
    const id = lerId(req.params.id, res);
    if (id == null) return;
    res.json(await cancelarVenda(id, req.body?.motivo));
  } catch (err) {
    next(err);
  }
});

export default router;
