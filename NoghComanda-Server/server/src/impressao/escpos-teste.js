/**
 * Cupom mínimo ESC/POS para validar que a impressora responde.
 * ASCII puro (sem iconv) — basta para teste de conexão/corte.
 */

/**
 * @param {{ nome?: string, colunas?: number, cortar?: boolean }} [opts]
 * @returns {Buffer}
 */
export function montarCupomTeste(opts = {}) {
  const nome = String(opts.nome ?? 'Impressora').slice(0, 32);
  const colunas = Number(opts.colunas) === 32 ? 32 : 48;
  const cortar = opts.cortar !== false;
  const agora = new Date().toLocaleString('pt-BR');

  const linha = (ch = '-') => ch.repeat(colunas);
  const centro = (txt) => {
    const t = String(txt).slice(0, colunas);
    const pad = Math.max(0, Math.floor((colunas - t.length) / 2));
    return ' '.repeat(pad) + t;
  };

  const ESC = 0x1b;
  const GS = 0x1d;
  const partes = [];

  // ESC @ — init
  partes.push(Buffer.from([ESC, 0x40]));
  // ESC a 1 — center
  partes.push(Buffer.from([ESC, 0x61, 1]));
  // ESC E 1 — bold on
  partes.push(Buffer.from([ESC, 0x45, 1]));
  partes.push(Buffer.from(`${centro('TESTE GERENTLY')}\n`, 'ascii'));
  // bold off
  partes.push(Buffer.from([ESC, 0x45, 0]));
  // left
  partes.push(Buffer.from([ESC, 0x61, 0]));
  partes.push(Buffer.from(`${linha()}\n`, 'ascii'));
  partes.push(Buffer.from(`Impressora: ${nome}\n`, 'ascii'));
  partes.push(Buffer.from(`Quando: ${agora}\n`, 'ascii'));
  partes.push(Buffer.from('Se voce leu isto, a impressora\n', 'ascii'));
  partes.push(Buffer.from('recebeu o cupom de teste.\n', 'ascii'));
  partes.push(Buffer.from(`${linha()}\n\n\n`, 'ascii'));

  if (cortar) {
    // GS V 0 — full cut
    partes.push(Buffer.from([GS, 0x56, 0x00]));
  }

  return Buffer.concat(partes);
}
