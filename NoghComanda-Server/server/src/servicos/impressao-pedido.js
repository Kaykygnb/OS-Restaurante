/**
 * Impressão ao lançar pedido:
 * - PRODUCAO: roteia por categoria → impressora (fallback: impressora do doc PRODUCAO)
 * - PEDIDO_*: via de controle do canal (se AUTOMATICO)
 */

import { prisma } from '../db.js';
import { enviarParaImpressora } from '../impressao/enviar.js';
import { montarCupomPedidoCanal } from '../impressao/escpos-pedido.js';
import { montarCupomProducao } from '../impressao/escpos-producao.js';
import { listarDocumentosImpressao } from './documentos-impressao.js';

const CANAL_DOC = {
  MESA: 'PEDIDO_MESA',
  BALCAO: 'PEDIDO_BALCAO',
  VENDA_RAPIDA: 'PEDIDO_BALCAO',
  ENTREGA: 'PEDIDO_ENTREGA',
  RETIRADA: 'PEDIDO_RETIRADA',
};

const LABEL_CANAL = {
  MESA: 'MESA',
  BALCAO: 'BALCAO',
  VENDA_RAPIDA: 'VENDA RAPIDA',
  ENTREGA: 'ENTREGA',
  RETIRADA: 'RETIRADA',
};

async function mapaDocs() {
  const docs = await listarDocumentosImpressao();
  return new Map(docs.map((d) => [d.tipo, d]));
}

async function carregarImpressora(id) {
  if (!id) return null;
  return prisma.impressora.findFirst({
    where: { id, status: true },
  });
}

async function impressorasDaCategoria(categoriaId) {
  const ligacoes = await prisma.impressoraCategoria.findMany({
    where: { categoriaId, impressora: { status: true } },
    include: { impressora: true },
  });
  return ligacoes.map((l) => l.impressora).filter(Boolean);
}

async function imprimirVias(impressora, payload, vias) {
  const n = Math.min(5, Math.max(1, vias || 1));
  for (let i = 0; i < n; i += 1) {
    await enviarParaImpressora(impressora, payload);
  }
}

/**
 * @param {{
 *   venda: object,
 *   pedido: object,
 * }} opts
 */
export async function imprimirAoEnviarPedido({ venda, pedido }) {
  const avisos = [];
  let ok = 0;
  let falhas = 0;

  const docs = await mapaDocs();
  const cfgProd = docs.get('PRODUCAO');

  // ---- PRODUÇÃO (itens que exigem preparo) ----
  if (cfgProd?.modo === 'AUTOMATICO') {
    const itensPed = pedido.itens ?? [];
    const enriquecidos = [];
    for (const item of itensPed) {
      if (item.cancelado) continue;
      let produto = null;
      if (item.produtoId) {
        produto = await prisma.produto.findUnique({
          where: { id: item.produtoId },
          select: {
            id: true,
            exigePreparo: true,
            categoriaId: true,
            categoria: { select: { nome: true } },
          },
        });
      }
      // Sem produto (snapshot órfão): assume preparo
      const exige = produto ? produto.exigePreparo !== false : true;
      if (!exige) continue;
      enriquecidos.push({
        item,
        categoriaId: produto?.categoriaId ?? null,
        categoriaNome: produto?.categoria?.nome ?? null,
      });
    }

    if (enriquecidos.length) {
      /** @type {Map<number, { impressora: object, itens: typeof enriquecidos }>} */
      const buckets = new Map();
      const fallback = await carregarImpressora(cfgProd.impressoraId);

      for (const row of enriquecidos) {
        let destinos = row.categoriaId
          ? await impressorasDaCategoria(row.categoriaId)
          : [];
        if (!destinos.length && fallback) destinos = [fallback];
        if (!destinos.length) {
          avisos.push(
            `"${row.item.nomeProduto}" sem impressora de produção (ligue a categoria ou defina impressora em Documentos → Produção)`,
          );
          continue;
        }
        for (const imp of destinos) {
          const bucket = buckets.get(imp.id) ?? { impressora: imp, itens: [] };
          bucket.itens.push(row);
          buckets.set(imp.id, bucket);
        }
      }

      for (const { impressora, itens } of buckets.values()) {
        const payload = montarCupomProducao({
          colunas: impressora.colunas,
          cortar: impressora.temGuilhotina !== false,
          codigoPedido: pedido.codigo,
          codigoVenda: venda.codigo,
          canal: LABEL_CANAL[venda.tipo] || venda.tipo,
          mesa: venda.mesa?.numero != null ? String(venda.mesa.numero) : null,
          setor: impressora.nome,
          itens: itens.map(({ item }) => ({
            quantidade: item.quantidade,
            nome: item.nomeProduto,
            tamanho: item.nomeTamanho,
            observacao: item.observacao,
            extras: (item.extras ?? []).map(
              (e) =>
                `${e.quantidade}x ${e.nomeExtra}${
                  e.nomeTamanho && e.nomeTamanho !== 'Único'
                    ? ` (${e.nomeTamanho})`
                    : ''
                }`,
            ),
          })),
        });
        try {
          await imprimirVias(impressora, payload, cfgProd.vias);
          ok += 1;
        } catch (err) {
          falhas += 1;
          avisos.push(
            `Produção (${impressora.nome}): ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }
    }
  } else if (cfgProd?.modo === 'NUNCA') {
    avisos.push('Produção desligada (modo NUNCA)');
  } else if (cfgProd?.modo === 'MANUAL') {
    avisos.push('Produção em modo MANUAL — não imprimiu automaticamente');
  }

  // ---- VIA DO CANAL (PEDIDO_MESA / BALCAO / …) ----
  const tipoCanal = CANAL_DOC[venda.tipo];
  const cfgCanal = tipoCanal ? docs.get(tipoCanal) : null;
  if (cfgCanal?.modo === 'AUTOMATICO') {
    const impressora = await carregarImpressora(cfgCanal.impressoraId);
    if (!impressora) {
      avisos.push(
        `${tipoCanal}: sem impressora configurada em Documentos`,
      );
    } else {
      const payload = montarCupomPedidoCanal({
        colunas: impressora.colunas,
        cortar: impressora.temGuilhotina !== false,
        titulo: LABEL_CANAL[venda.tipo] || tipoCanal,
        mesa: venda.mesa?.numero != null ? String(venda.mesa.numero) : null,
        codigoPedido: pedido.codigo,
        codigoVenda: venda.codigo,
        clienteNome: venda.clienteNome,
        clienteTelefone: venda.clienteTelefone,
        clienteEndereco: venda.clienteEndereco,
        itens: pedido.itens ?? [],
      });
      try {
        await imprimirVias(impressora, payload, cfgCanal.vias);
        ok += 1;
      } catch (err) {
        falhas += 1;
        avisos.push(
          `${tipoCanal} (${impressora.nome}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }

  return {
    status: falhas && !ok ? 'ERRO' : ok ? (falhas ? 'PARCIAL' : 'OK') : 'VAZIO',
    ok,
    falhas,
    avisos,
  };
}
