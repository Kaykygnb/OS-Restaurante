import { criarEscPos } from './escpos-texto.js';

/**
 * Cupom de produção (cozinha/bar).
 * @param {{
 *   colunas?: number,
 *   cortar?: boolean,
 *   codigoPedido: string,
 *   codigoVenda: string,
 *   canal: string,
 *   mesa?: string | null,
 *   setor?: string | null,
 *   itens: Array<{
 *     quantidade: number,
 *     nome: string,
 *     tamanho?: string | null,
 *     observacao?: string | null,
 *     extras?: string[],
 *   }>,
 * }} opts
 */
export function montarCupomProducao(opts) {
  const b = criarEscPos(opts.colunas);
  b.init();
  b.align('centro').bold(true).grande(true);
  b.texto(String(opts.canal || 'PEDIDO').toUpperCase());
  b.grande(false).bold(false);
  if (opts.mesa) {
    b.bold(true).grande(true).texto(`MESA ${opts.mesa}`).grande(false).bold(false);
  }
  b.bold(true).texto(`VIA ${(opts.setor || 'PRODUCAO').toUpperCase()}`).bold(false);
  b.texto(`Pedido ${opts.codigoPedido}`);
  b.separador('=');
  b.align('esquerda');
  b.texto(`Venda ${opts.codigoVenda}`);
  b.texto(new Date().toLocaleString('pt-BR'));
  b.separador('-');

  for (const item of opts.itens ?? []) {
    const tam =
      item.tamanho && item.tamanho !== 'Unico' && item.tamanho !== 'Único'
        ? ` (${item.tamanho})`
        : '';
    b.bold(true).grande(true);
    b.texto(`${item.quantidade}x ${item.nome}${tam}`);
    b.grande(false).bold(false);
    for (const ex of item.extras ?? []) b.texto(`  + ${ex}`);
    if (item.observacao) {
      b.bold(true).texto(`  OBS: ${item.observacao}`).bold(false);
    }
    b.texto('');
  }

  b.separador('=');
  b.feed(2);
  b.cut(opts.cortar !== false);
  return b.buffer();
}
