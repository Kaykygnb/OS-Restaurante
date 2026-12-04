/**
 * Vendas: abrir conta, enviar pedidos, status, pagar e fechar.
 */

import { prisma } from '../db.js';
import {
  fluxoDoTipoVenda,
  proximosDoFluxo,
  statusInicialDoFluxo,
} from '../util/fluxo-pedido.js';
import {
  limparVendasVazias,
  limparVendasVaziasMesa,
  vendaTemProduto,
} from './mesas.js';
import { imprimirAoEnviarPedido } from './impressao-pedido.js';
import { proximoCodigo } from '../util/sequencia.js';
import { erroHttp } from '../util/singleton.js';
import { garantirUm } from '../util/singleton.js';
import { garantirSessaoAberta } from './caixas.js';

const TIPOS = new Set(['MESA', 'BALCAO', 'ENTREGA', 'RETIRADA', 'VENDA_RAPIDA']);

const INCLUDE_VENDA = {
  mesa: true,
  pedidos: {
    orderBy: { id: 'asc' },
    include: {
      itens: {
        orderBy: { id: 'asc' },
        include: { extras: { orderBy: { id: 'asc' } } },
      },
    },
  },
  pagamentos: {
    orderBy: { id: 'asc' },
    include: { formaPagamento: true },
  },
};

function includeVenda() {
  return INCLUDE_VENDA;
}

/** Transições = próximo passo do fluxo configurado + CANCELADO. */
function proximosStatus(tipo, atual, op) {
  const fluxo = fluxoDoTipoVenda(tipo, op);
  return proximosDoFluxo(fluxo, atual);
}

async function validarTipoOperacao(tipo) {
  const op = await garantirUm(prisma, 'operacao');
  const ok =
    (tipo === 'MESA' && op.aceitaMesa) ||
    (tipo === 'BALCAO' && op.aceitaBalcao) ||
    (tipo === 'VENDA_RAPIDA' && op.aceitaBalcao) ||
    (tipo === 'ENTREGA' && op.aceitaEntrega) ||
    (tipo === 'RETIRADA' && op.aceitaRetirada);
  if (!ok) {
    throw erroHttp(400, `Canal ${tipo} não está habilitado na operação`);
  }
  return op;
}

function linhaItemSubtotal(item) {
  if (item.cancelado) return 0;
  const extras = (item.extras ?? []).reduce(
    (s, e) => s + e.precoCentavos * e.quantidade,
    0,
  );
  return (item.precoCentavos + extras) * item.quantidade;
}

export function calcularTotaisVenda(venda) {
  let subtotal = 0;
  for (const pedido of venda.pedidos ?? []) {
    if (pedido.status === 'CANCELADO') continue;
    for (const item of pedido.itens ?? []) {
      subtotal += linhaItemSubtotal(item);
    }
  }
  const desconto = venda.descontoCentavos ?? 0;
  const acrescimo = venda.acrescimoCentavos ?? 0;
  const taxaServico = venda.taxaServicoAplicada
    ? venda.taxaServicoCentavos ?? 0
    : 0;
  const taxaEntrega = venda.taxaEntregaCentavos ?? 0;
  const total = Math.max(
    0,
    subtotal - desconto + acrescimo + taxaServico + taxaEntrega,
  );
  const pago = (venda.pagamentos ?? [])
    .filter((p) => !p.estornadoEm)
    .reduce((s, p) => s + p.valorCentavos, 0);
  return { subtotal, desconto, acrescimo, taxaServico, taxaEntrega, total, pago, resto: Math.max(0, total - pago) };
}

export function serializarVenda(venda) {
  if (!venda) return null;
  const totais = calcularTotaisVenda(venda);
  return { ...venda, totais };
}

async function montarItensSnapshot(tx, itensBody) {
  if (!Array.isArray(itensBody) || itensBody.length === 0) {
    throw erroHttp(400, 'Informe ao menos 1 item');
  }

  const montados = [];
  for (const raw of itensBody) {
    const tamanhoId = Number(raw.tamanhoId);
    const quantidade = Number(raw.quantidade ?? 1);
    if (!Number.isFinite(tamanhoId)) throw erroHttp(400, 'tamanhoId inválido');
    if (!Number.isSafeInteger(quantidade) || quantidade < 1) {
      throw erroHttp(400, 'quantidade inválida');
    }

    const tamanho = await tx.tamanho.findUnique({
      where: { id: tamanhoId },
      include: { produto: true },
    });
    if (!tamanho || !tamanho.status || !tamanho.produto?.status) {
      throw erroHttp(400, `Tamanho ${tamanhoId} indisponível`);
    }

    const extras = [];
    for (const ex of raw.extras ?? []) {
      const tamanhoExtraId = Number(ex.tamanhoExtraId);
      const qtd = Number(ex.quantidade ?? 1);
      if (!Number.isFinite(tamanhoExtraId)) {
        throw erroHttp(400, 'tamanhoExtraId inválido');
      }
      if (!Number.isSafeInteger(qtd) || qtd < 1) {
        throw erroHttp(400, 'quantidade de extra inválida');
      }
      const te = await tx.tamanhoExtra.findUnique({
        where: { id: tamanhoExtraId },
        include: { extra: true },
      });
      if (!te || !te.status || !te.extra?.status) {
        throw erroHttp(400, `Extra ${tamanhoExtraId} indisponível`);
      }
      extras.push({
        nomeExtra: te.extra.nome,
        nomeTamanho: te.nome,
        precoCentavos: te.precoCentavos,
        quantidade: qtd,
        extraId: te.extraId,
        tamanhoExtraId: te.id,
      });
    }

    montados.push({
      nomeProduto: tamanho.produto.nome,
      nomeTamanho: tamanho.nome,
      precoCentavos: tamanho.precoCentavos,
      quantidade,
      observacao: raw.observacao?.trim() || null,
      produtoId: tamanho.produtoId,
      tamanhoId: tamanho.id,
      extras,
    });
  }
  return montados;
}

export async function listarVendas({ status, tipo, todas = false } = {}) {
  // Sem rascunho: some com venda aberta vazia antes de listar.
  await limparVendasVazias();

  const where = {};
  if (status) where.status = String(status).toUpperCase();
  else if (!todas) where.status = 'ABERTA';
  if (tipo) where.tipo = String(tipo).toUpperCase();

  const lista = await prisma.venda.findMany({
    where,
    orderBy: [{ abertoEm: 'desc' }, { id: 'desc' }],
    include: includeVenda(),
  });
  // Só mostra abertas que ainda têm produto (defesa extra).
  const filtrada =
    where.status === 'ABERTA'
      ? lista.filter((v) => vendaTemProduto(v))
      : lista;
  return filtrada.map(serializarVenda);
}

export async function buscarVenda(id) {
  const venda = await prisma.venda.findUnique({
    where: { id },
    include: includeVenda(),
  });
  return serializarVenda(venda);
}

export async function abrirVenda(body = {}) {
  const tipo = String(body.tipo ?? '').toUpperCase();
  if (!TIPOS.has(tipo)) {
    throw erroHttp(400, `tipo inválido. Use: ${[...TIPOS].join(', ')}`);
  }
  const op = await validarTipoOperacao(tipo);

  let mesaId = null;
  if (tipo === 'MESA') {
    mesaId = Number(body.mesaId);
    if (!Number.isFinite(mesaId)) throw erroHttp(400, 'mesaId obrigatório');
    const mesa = await prisma.mesa.findUnique({ where: { id: mesaId } });
    if (!mesa?.status) throw erroHttp(404, 'Mesa não encontrada');

    // Sem rascunho: limpa venda aberta vazia; só bloqueia se já tem produto.
    await limparVendasVaziasMesa(mesaId);
    const aberta = await prisma.venda.findFirst({
      where: { mesaId, status: 'ABERTA' },
      include: {
        pedidos: { include: { itens: { select: { cancelado: true } } } },
      },
    });
    if (aberta && vendaTemProduto(aberta)) {
      throw erroHttp(
        409,
        `Mesa ${mesa.numero} ocupada (${aberta.codigo}) — já tem produtos lançados`,
      );
    }
  }

  const cfgTaxa = await garantirUm(prisma, 'taxaServico');
  const podeTaxa =
    tipo === 'MESA' || (cfgTaxa.apenasMesa === false && tipo !== 'ENTREGA');
  let taxaServicoAplicada = false;
  if (podeTaxa) {
    if (body.aplicarTaxaServico === true || (cfgTaxa.obrigatoria && tipo === 'MESA')) {
      taxaServicoAplicada = true;
    }
  }
  const taxaServicoCentavos = 0;

  let taxaEntregaCentavos = 0;
  if (tipo === 'ENTREGA') {
    taxaEntregaCentavos = Number(body.taxaEntregaCentavos ?? 0);
    if (!Number.isSafeInteger(taxaEntregaCentavos) || taxaEntregaCentavos < 0) {
      throw erroHttp(400, 'taxaEntregaCentavos inválida');
    }
  }

  const ehAgendado = Boolean(body.ehAgendado);
  let agendadoPara = null;
  if (ehAgendado) {
    agendadoPara = new Date(body.agendadoPara);
    if (Number.isNaN(agendadoPara.getTime())) {
      throw erroHttp(400, 'agendadoPara inválido');
    }
  }

  const venda = await prisma.$transaction(async (tx) => {
    const codigo = await proximoCodigo(tx, 'VENDA', 'VD');
    return tx.venda.create({
      data: {
        codigo,
        tipo,
        status: 'ABERTA',
        mesaId,
        clienteNome: body.clienteNome?.trim() || null,
        clienteTelefone: body.clienteTelefone?.trim() || null,
        clienteEndereco: body.clienteEndereco?.trim() || null,
        observacao: body.observacao?.trim() || null,
        ehAgendado,
        agendadoPara,
        taxaServicoAplicada,
        taxaServicoCentavos,
        taxaEntregaCentavos,
        descontoCentavos: Number(body.descontoCentavos ?? 0) || 0,
        acrescimoCentavos: Number(body.acrescimoCentavos ?? 0) || 0,
      },
      include: includeVenda(),
    });
  });

  return serializarVenda(venda);
}

export async function atualizarVenda(id, body = {}) {
  const atual = await prisma.venda.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Venda não encontrada');
  if (atual.status !== 'ABERTA') throw erroHttp(400, 'Venda não está aberta');

  const data = {};
  for (const k of [
    'clienteNome',
    'clienteTelefone',
    'clienteEndereco',
    'observacao',
  ]) {
    if (body[k] !== undefined) {
      data[k] = body[k] === null ? null : String(body[k]).trim() || null;
    }
  }
  for (const k of ['descontoCentavos', 'acrescimoCentavos', 'taxaEntregaCentavos']) {
    if (body[k] !== undefined) {
      const n = Number(body[k]);
      if (!Number.isSafeInteger(n) || n < 0) throw erroHttp(400, `${k} inválido`);
      data[k] = n;
    }
  }
  if (body.aplicarTaxaServico !== undefined) {
    data.taxaServicoAplicada = Boolean(body.aplicarTaxaServico);
  }

  const venda = await prisma.venda.update({
    where: { id },
    data,
    include: includeVenda(),
  });
  return serializarVenda(await sincronizarTaxaServico(venda));
}

/** Recalcula taxaServicoCentavos a partir do % configurado × subtotal. */
async function sincronizarTaxaServico(venda) {
  if (!venda.taxaServicoAplicada) {
    if (venda.taxaServicoCentavos !== 0) {
      return prisma.venda.update({
        where: { id: venda.id },
        data: { taxaServicoCentavos: 0 },
        include: includeVenda(),
      });
    }
    return venda;
  }
  const cfg = await garantirUm(prisma, 'taxaServico');
  const { subtotal } = calcularTotaisVenda({
    ...venda,
    taxaServicoAplicada: false,
    taxaServicoCentavos: 0,
  });
  const valor = Math.round((subtotal * cfg.percentual) / 100);
  if (valor === venda.taxaServicoCentavos) return venda;
  return prisma.venda.update({
    where: { id: venda.id },
    data: { taxaServicoCentavos: valor },
    include: includeVenda(),
  });
}

export async function enviarPedido(vendaId, body = {}) {
  const venda = await prisma.venda.findUnique({ where: { id: vendaId } });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');
  if (venda.status !== 'ABERTA') throw erroHttp(400, 'Venda não está aberta');

  const op = await garantirUm(prisma, 'operacao');
  const statusInicial = statusInicialDoFluxo(venda.tipo, op);

  const { baixarVenda } = await import('./estoque/estoqueService.js');

  const criado = await prisma.$transaction(async (tx) => {
    const itens = await montarItensSnapshot(tx, body.itens);
    const codigo = await proximoCodigo(tx, 'PEDIDO', 'PD');
    const pedido = await tx.pedido.create({
      data: {
        codigo,
        status: statusInicial,
        prontoEm: statusInicial === 'PRONTO' ? new Date() : null,
        vendaId,
        itens: {
          create: itens.map((i) => ({
            nomeProduto: i.nomeProduto,
            nomeTamanho: i.nomeTamanho,
            precoCentavos: i.precoCentavos,
            quantidade: i.quantidade,
            observacao: i.observacao,
            produtoId: i.produtoId,
            tamanhoId: i.tamanhoId,
            extras: { create: i.extras },
          })),
        },
      },
      include: {
        itens: { include: { extras: true } },
      },
    });

    // * Baixa de estoque no "Enviado" (persistência = sai do rascunho da UI).
    // * Mesma transação do pedido: se a baixa falhar, o item não fica gravado.
    for (const item of pedido.itens) {
      await baixarVenda(tx, {
        pedidoItemId: item.id,
        tamanhoId: item.tamanhoId,
        quantidade: item.quantidade,
        extras: (item.extras || []).map((e) => ({
          tamanhoExtraId: e.tamanhoExtraId,
          quantidade: e.quantidade,
        })),
      });
    }
    return pedido;
  });

  const completa = await prisma.venda.findUnique({
    where: { id: vendaId },
    include: includeVenda(),
  });
  const vendaSerial = serializarVenda(await sincronizarTaxaServico(completa));

  let impressao = { status: 'VAZIO', ok: 0, falhas: 0, avisos: [] };
  try {
    impressao = await imprimirAoEnviarPedido({
      venda: vendaSerial,
      pedido: criado,
    });
  } catch (err) {
    impressao = {
      status: 'ERRO',
      ok: 0,
      falhas: 1,
      avisos: [err instanceof Error ? err.message : String(err)],
    };
  }

  return {
    pedido: criado,
    venda: vendaSerial,
    impressao,
  };
}

export async function atualizarStatusPedido(vendaId, pedidoId, statusRaw) {
  const status = String(statusRaw ?? '').toUpperCase();
  const venda = await prisma.venda.findUnique({ where: { id: vendaId } });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');

  const pedido = await prisma.pedido.findFirst({
    where: { id: pedidoId, vendaId },
  });
  if (!pedido) throw erroHttp(404, 'Pedido não encontrado');

  const op = await garantirUm(prisma, 'operacao');
  const permitidos = proximosStatus(venda.tipo, pedido.status, op);
  if (!permitidos.includes(status)) {
    throw erroHttp(
      400,
      `Transição inválida: ${pedido.status} → ${status}. Permitidos: ${permitidos.join(', ') || 'nenhum'}`,
    );
  }

  const data = { status };
  const agora = new Date();
  if (status === 'PREPARO') data.preparoEm = agora;
  if (status === 'PRONTO') data.prontoEm = agora;
  if (status === 'SAIU') data.saiuEm = agora;
  if (status === 'ENTREGUE') data.entregueEm = agora;
  if (status === 'FINALIZADO') data.finalizadoEm = agora;

  await prisma.pedido.update({ where: { id: pedidoId }, data });
  return buscarVenda(vendaId);
}

/**
 * Cancela item e trata estoque conforme status do pedido (onda).
 * @param {string} [estoqueAcao] 'devolver' | 'perda' — obrigatório se pedido em PREPARO
 */
export async function cancelarItem(
  vendaId,
  pedidoId,
  itemId,
  motivo,
  estoqueAcao,
) {
  const venda = await prisma.venda.findUnique({ where: { id: vendaId } });
  if (!venda || venda.status !== 'ABERTA') {
    throw erroHttp(400, 'Venda não está aberta');
  }
  const item = await prisma.pedidoItem.findFirst({
    where: { id: itemId, pedidoId, pedido: { vendaId } },
    include: { pedido: true },
  });
  if (!item) throw erroHttp(404, 'Item não encontrado');
  if (item.cancelado) throw erroHttp(400, 'Item já cancelado');

  const {
    estornarVenda,
    registrarPerdaDeCancelamento,
  } = await import('./estoque/estoqueService.js');

  const statusPed = item.pedido.status
  const acaoNorm = String(estoqueAcao || '').toLowerCase()

  // * Em preparo: gerente escolhe devolver OU perda (obrigatório)
  if (statusPed === 'PREPARO') {
    if (acaoNorm !== 'devolver' && acaoNorm !== 'perda') {
      throw erroHttp(
        400,
        'Em preparo: informe estoqueAcao = "devolver" ou "perda"',
      )
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.pedidoItem.update({
      where: { id: itemId },
      data: {
        cancelado: true,
        canceladoEm: new Date(),
        canceladoMotivo: motivo?.trim() || null,
        cancelamentoEstoqueAcao:
          statusPed === 'PREPARO'
            ? acaoNorm
            : statusPed === 'RECEBIDO'
              ? 'devolver'
              : 'perda',
      },
    })

    const devolver =
      statusPed === 'RECEBIDO' ||
      (statusPed === 'PREPARO' && acaoNorm === 'devolver')

    if (devolver) {
      await estornarVenda(tx, {
        pedidoItemId: itemId,
        motivo: motivo?.trim() || 'Cancelamento — devolução ao estoque',
      })
    } else {
      // * PREPARO+perda ou PRONTO+: mantém baixa + registra alerta de perda
      await registrarPerdaDeCancelamento(tx, {
        pedidoItemId: itemId,
        motivo: motivo?.trim() || 'Cancelamento — perda',
      })
    }
  })

  const completa = await prisma.venda.findUnique({
    where: { id: vendaId },
    include: includeVenda(),
  });
  return serializarVenda(await sincronizarTaxaServico(completa));
}

export async function registrarPagamento(vendaId, body = {}) {
  const venda = await prisma.venda.findUnique({
    where: { id: vendaId },
    include: includeVenda(),
  });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');
  if (venda.status !== 'ABERTA') throw erroHttp(400, 'Venda não está aberta');

  const sincronizada = await sincronizarTaxaServico(venda);
  const totais = calcularTotaisVenda(sincronizada);

  const formaPagamentoId = Number(body.formaPagamentoId);
  if (!Number.isFinite(formaPagamentoId)) {
    throw erroHttp(400, 'formaPagamentoId inválido');
  }
  const forma = await prisma.formaPagamento.findUnique({
    where: { id: formaPagamentoId },
  });
  if (!forma?.status) throw erroHttp(404, 'Forma de pagamento inválida');

  let valorCentavos = Number(body.valorCentavos);
  if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0) {
    throw erroHttp(400, 'valorCentavos inválido');
  }
  if (valorCentavos > totais.resto) {
    throw erroHttp(400, `Valor acima do restante (${totais.resto})`);
  }

  let valorRecebido = Number(body.valorRecebidoCentavos ?? valorCentavos);
  if (!Number.isSafeInteger(valorRecebido) || valorRecebido < valorCentavos) {
    throw erroHttp(400, 'valorRecebidoCentavos inválido');
  }
  let troco = 0;
  if (forma.permiteTroco) {
    troco = Math.max(0, valorRecebido - valorCentavos);
  } else {
    valorRecebido = valorCentavos;
  }

  let caixaSessaoId = null;
  if (body.caixaSessaoId != null && body.caixaSessaoId !== '') {
    const sessao = await garantirSessaoAberta(body.caixaSessaoId);
    caixaSessaoId = sessao.id;
  }

  await prisma.pagamento.create({
    data: {
      vendaId,
      formaPagamentoId,
      valorCentavos,
      valorRecebidoCentavos: valorRecebido,
      trocoCentavos: troco,
      caixaSessaoId,
    },
  });

  return buscarVenda(vendaId);
}

/** Estorna pagamento (sai do total pago e do caixa da sessão). */
export async function estornarPagamento(vendaId, pagamentoId, body = {}) {
  const venda = await prisma.venda.findUnique({ where: { id: vendaId } });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');
  if (venda.status === 'CANCELADA') {
    throw erroHttp(400, 'Venda cancelada');
  }

  const pag = await prisma.pagamento.findFirst({
    where: { id: pagamentoId, vendaId },
  });
  if (!pag) throw erroHttp(404, 'Pagamento não encontrado');
  if (pag.estornadoEm) throw erroHttp(400, 'Pagamento já estornado');

  let estornadoPorUsuarioId = null;
  if (body.usuarioId != null && body.usuarioId !== '') {
    const uid = Number(body.usuarioId);
    if (!Number.isFinite(uid)) throw erroHttp(400, 'usuarioId inválido');
    const u = await prisma.usuario.findUnique({ where: { id: uid } });
    if (!u || !u.status) throw erroHttp(404, 'Usuário não encontrado');
    estornadoPorUsuarioId = u.id;
  }

  const motivo =
    body.motivo === undefined || body.motivo === null
      ? null
      : String(body.motivo).trim() || null;

  await prisma.pagamento.update({
    where: { id: pagamentoId },
    data: {
      estornadoEm: new Date(),
      estornoMotivo: motivo,
      estornadoPorUsuarioId,
    },
  });

  return buscarVenda(vendaId);
}

export async function fecharVenda(vendaId) {
  const venda = await prisma.venda.findUnique({
    where: { id: vendaId },
    include: includeVenda(),
  });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');
  if (venda.status !== 'ABERTA') throw erroHttp(400, 'Venda não está aberta');

  const sincronizada = await sincronizarTaxaServico(venda);
  const totais = calcularTotaisVenda(sincronizada);
  if (totais.resto > 0) {
    throw erroHttp(400, `Ainda falta pagar ${totais.resto} centavos`);
  }

  const fechada = await prisma.venda.update({
    where: { id: vendaId },
    data: {
      status: 'FECHADA',
      fechadoEm: new Date(),
      subtotalCentavos: totais.subtotal,
      totalCentavos: totais.total,
      taxaServicoCentavos: totais.taxaServico,
    },
    include: includeVenda(),
  });
  return serializarVenda(fechada);
}

export async function cancelarVenda(vendaId, motivo) {
  const venda = await prisma.venda.findUnique({ where: { id: vendaId } });
  if (!venda) throw erroHttp(404, 'Venda não encontrada');
  if (venda.status !== 'ABERTA') throw erroHttp(400, 'Só cancela venda aberta');

  const cancelada = await prisma.venda.update({
    where: { id: vendaId },
    data: {
      status: 'CANCELADA',
      canceladoEm: new Date(),
      canceladoMotivo: motivo?.trim() || null,
    },
    include: includeVenda(),
  });
  return serializarVenda(cancelada);
}
