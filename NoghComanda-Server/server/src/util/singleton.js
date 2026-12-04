/**
 * Garante 1 registro na tabela (cria com defaults do Prisma se vazio).
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {string} model — nome do delegate (ex.: 'estabelecimento')
 */
export async function garantirUm(prisma, model) {
  const delegate = prisma[model];
  const existente = await delegate.findFirst({ orderBy: { id: 'asc' } });
  if (existente) return existente;
  return delegate.create({ data: {} });
}

export function erroHttp(status, message) {
  const erro = new Error(message);
  erro.status = status;
  return erro;
}

/** Pick só chaves permitidas do body (ignora id/createdAt/updatedAt). */
export function pegarCampos(body, permitidos) {
  const data = {};
  for (const chave of permitidos) {
    if (body?.[chave] !== undefined) data[chave] = body[chave];
  }
  return data;
}
