import { criarEscPos } from './escpos-texto.js';

/**
 * Via de controle do pedido (caixa / balcão / entrega).
 */
export function montarCupomPedidoCanal(opts) {
  const b = criarEscPos(opts.colunas);
  b.init();
  b.align('centro').bold(true).grande(true);
  b.texto(String(opts.titulo || 'PEDIDO').toUpperCase());
  b.grande(false);
  if (opts.mesa) b.texto(`MESA ${opts.mesa}`);
  b.texto(`${opts.codigoPedido} / ${opts.codigoVenda}`);
  b.bold(false);
  b.separador('=');
  b.align('esquerda');
  if (opts.clienteNome) b.texto(`Cliente: ${opts.clienteNome}`);
  if (opts.clienteTelefone) b.texto(`Tel: ${opts.clienteTelefone}`);
  if (opts.clienteEndereco) b.texto(`End: ${opts.clienteEndereco}`);
  b.texto(new Date().toLocaleString('pt-BR'));
  b.separador('-');

  let total = 0;
  for (const item of opts.itens ?? []) {
    const extrasSum = (item.extras ?? []).reduce(
      (s, e) => s + (e.precoCentavos || 0) * (e.quantidade || 1),
      0,
    );
    const linha = (item.precoCentavos + extrasSum) * item.quantidade;
    total += linha;
    const tam =
      item.nomeTamanho && item.nomeTamanho !== 'Unico' && item.nomeTamanho !== 'Único'
        ? ` (${item.nomeTamanho})`
        : '';
    b.texto(`${item.quantidade}x ${item.nomeProduto}${tam}`);
    for (const ex of item.extras ?? []) {
      b.texto(
        `  + ${ex.quantidade}x ${ex.nomeExtra}${
          ex.nomeTamanho && ex.nomeTamanho !== 'Unico' ? ` ${ex.nomeTamanho}` : ''
        }`,
      );
    }
    if (item.observacao) b.texto(`  OBS: ${item.observacao}`);
    b.texto(`  R$ ${(linha / 100).toFixed(2).replace('.', ',')}`);
    b.texto('');
  }

  b.separador('-');
  b.bold(true).texto(`TOTAL R$ ${(total / 100).toFixed(2).replace('.', ',')}`).bold(false);
  b.feed(2);
  b.cut(opts.cortar !== false);
  return b.buffer();
}
