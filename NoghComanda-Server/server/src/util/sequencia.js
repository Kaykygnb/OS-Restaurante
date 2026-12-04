/** Gera códigos sequenciais: VD0001, PD0001… */

export async function proximoCodigo(tx, nome, prefixo, digitos = 4) {
  const atual = await tx.sequencia.upsert({
    where: { nome },
    create: { nome, ultimo: 1 },
    update: { ultimo: { increment: 1 } },
  });
  return `${prefixo}${String(atual.ultimo).padStart(digitos, '0')}`;
}
