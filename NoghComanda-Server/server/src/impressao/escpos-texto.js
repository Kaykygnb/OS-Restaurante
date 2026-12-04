/**
 * Helpers ESC/POS ASCII (sem iconv) — estável no Windows RAW / TCP 9100.
 */

export function asciiSafe(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n]/g, '?');
}

export function criarEscPos(colunas = 48) {
  const cols = Number(colunas) === 32 ? 32 : 48;
  const ESC = 0x1b;
  const GS = 0x1d;
  const partes = [];

  const pushRaw = (buf) => partes.push(Buffer.isBuffer(buf) ? buf : Buffer.from(buf));
  const pushTxt = (txt) => pushRaw(Buffer.from(asciiSafe(txt), 'ascii'));

  return {
    colunas: cols,
    init() {
      pushRaw([ESC, 0x40]);
      return this;
    },
    align(modo) {
      const n = modo === 'centro' ? 1 : modo === 'direita' ? 2 : 0;
      pushRaw([ESC, 0x61, n]);
      return this;
    },
    bold(on) {
      pushRaw([ESC, 0x45, on ? 1 : 0]);
      return this;
    },
    /** Dupla altura+largura aproximada (GS !). */
    grande(on) {
      pushRaw([GS, 0x21, on ? 0x11 : 0x00]);
      return this;
    },
    texto(linha) {
      pushTxt(`${linha}\n`);
      return this;
    },
    separador(ch = '-') {
      pushTxt(`${ch.repeat(cols)}\n`);
      return this;
    },
    feed(n = 2) {
      for (let i = 0; i < n; i += 1) pushTxt('\n');
      return this;
    },
    cut(sim = true) {
      if (sim) pushRaw([GS, 0x56, 0x00]);
      return this;
    },
    buffer() {
      return Buffer.concat(partes);
    },
  };
}
