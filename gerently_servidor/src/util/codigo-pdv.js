/**
 * Códigos PDV únicos entre `tamanho` (produto) e `tamanhoExtra` (adicional/complemento).
 */

function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Maior código numérico já usado + 1 (string). */
export async function gerarProximoCodigo(tx) {
  const [produtos, extras] = await Promise.all([
    tx.tamanho.findMany({ select: { codigo: true } }),
    tx.tamanhoExtra.findMany({ select: { codigo: true } }),
  ]);

  let max = 0;
  for (const t of [...produtos, ...extras]) {
    const n = Number(t.codigo);
    if (Number.isSafeInteger(n) && n > max) max = n;
  }
  return String(max + 1);
}

async function codigoOcupado(tx, codigo) {
  const [a, b] = await Promise.all([
    tx.tamanho.findFirst({ where: { codigo } }),
    tx.tamanhoExtra.findFirst({ where: { codigo } }),
  ]);
  return Boolean(a || b);
}

/** Usa o código informado (normalizado) ou gera o próximo livre. */
export async function resolverCodigo(tx, codigoInformado) {
  const limpo =
    codigoInformado === undefined || codigoInformado === null
      ? ''
      : String(codigoInformado).trim().toUpperCase();

  if (!limpo) return gerarProximoCodigo(tx);

  if (await codigoOcupado(tx, limpo)) {
    throw erroHttp(409, `Código "${limpo}" já está em uso`);
  }
  return limpo;
}
