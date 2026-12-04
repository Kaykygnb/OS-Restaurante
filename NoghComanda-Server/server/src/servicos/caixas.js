/**
 * Terminais de caixa + sessões (turnos).
 * Vários caixas podem estar ABERTOS ao mesmo tempo;
 * 1 sessão aberta por terminal e 1 turno aberto por usuário.
 */

import { prisma } from '../db.js';
import { erroHttp } from '../util/singleton.js';

const TIPOS_MOV = new Set(['SANGRIA', 'SUPRIMENTO', 'DESPESA']);

async function garantirUsuario(usuarioId) {
  const id = Number(usuarioId);
  if (!Number.isFinite(id)) throw erroHttp(400, 'usuarioId inválido');
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u || !u.status) throw erroHttp(404, 'Usuário não encontrado');
  return u;
}

function serializarCaixa(c) {
  if (!c) return null;
  return {
    id: c.id,
    nome: c.nome,
    status: c.status,
    ordem: c.ordem,
    sessaoAberta: c.sessoes?.[0]
      ? {
          id: c.sessoes[0].id,
          abertoEm: c.sessoes[0].abertoEm,
          fundoAberturaCentavos: c.sessoes[0].fundoAberturaCentavos,
          abertoPorUsuarioId: c.sessoes[0].abertoPorUsuarioId,
          abertoPorNome: c.sessoes[0].abertoPor?.nome ?? null,
        }
      : null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

function serializarMovimento(m) {
  return {
    id: m.id,
    sessaoId: m.sessaoId,
    tipo: m.tipo,
    valorCentavos: m.valorCentavos,
    motivo: m.motivo,
    usuarioId: m.usuarioId,
    usuarioNome: m.usuario?.nome ?? null,
    criadoEm: m.criadoEm,
  };
}

function serializarConferencia(c) {
  return {
    id: c.id,
    rotulo: c.rotulo,
    formaPagamentoId: c.formaPagamentoId,
    formaPagamentoNome: c.formaPagamento?.nome ?? null,
    formaPagamentoCodigo: c.formaPagamento?.codigo ?? null,
    valorInformadoCentavos: c.valorInformadoCentavos,
    valorSistemaCentavos: c.valorSistemaCentavos,
    diferencaCentavos: c.diferencaCentavos,
  };
}

/**
 * Resumo operacional da sessão.
 * `cego=true` omite totais esperados (para tela de fechamento).
 */
function montarResumo(sessao, { cego = false } = {}) {
  const pagamentos = (sessao.pagamentos ?? []).filter((p) => !p.estornadoEm);
  const estornados = (sessao.pagamentos ?? []).filter((p) => p.estornadoEm);
  const movimentos = sessao.movimentos ?? [];

  const porForma = new Map();
  for (const p of pagamentos) {
    const key = p.formaPagamentoId;
    const atual = porForma.get(key) ?? {
      formaPagamentoId: key,
      codigo: p.formaPagamento?.codigo ?? 'OUTRO',
      nome: p.formaPagamento?.nome ?? 'Outro',
      permiteTroco: Boolean(p.formaPagamento?.permiteTroco),
      totalCentavos: 0,
      qtd: 0,
    };
    atual.totalCentavos += p.valorCentavos;
    atual.qtd += 1;
    porForma.set(key, atual);
  }

  let sangrias = 0;
  let suprimentos = 0;
  let despesas = 0;
  for (const m of movimentos) {
    if (m.tipo === 'SANGRIA') sangrias += m.valorCentavos;
    else if (m.tipo === 'SUPRIMENTO') suprimentos += m.valorCentavos;
    else if (m.tipo === 'DESPESA') despesas += m.valorCentavos;
  }

  const totalVendasCentavos = pagamentos.reduce((s, p) => s + p.valorCentavos, 0);

  // Dinheiro no gaveteiro: fundo + pagamentos em dinheiro (líquido) + suprimentos − sangrias − despesas
  let dinheiroVendas = 0;
  for (const p of pagamentos) {
    if (p.formaPagamento?.permiteTroco || p.formaPagamento?.codigo === 'DINHEIRO') {
      // O que ficou na gaveta = recebido − troco (= valorCentavos)
      dinheiroVendas += p.valorCentavos;
    }
  }
  const dinheiroSistemaCentavos =
    sessao.fundoAberturaCentavos + dinheiroVendas + suprimentos - sangrias - despesas;

  const base = {
    fundoAberturaCentavos: sessao.fundoAberturaCentavos,
    qtdPagamentos: pagamentos.length,
    qtdEstornos: estornados.length,
    totalVendasCentavos,
    sangriasCentavos: sangrias,
    suprimentosCentavos: suprimentos,
    despesasCentavos: despesas,
    movimentos: movimentos.map(serializarMovimento),
  };

  if (cego) {
    // Conferência cega: não devolve o esperado — só o que o operador precisa saber que existe
    return {
      ...base,
      formasParaContar: [
        { rotulo: 'DINHEIRO', nome: 'Dinheiro (gaveta)', formaPagamentoId: null },
        ...[...porForma.values()]
          .filter((f) => f.codigo !== 'DINHEIRO' && !f.permiteTroco)
          .map((f) => ({
            rotulo: f.codigo,
            nome: f.nome,
            formaPagamentoId: f.formaPagamentoId,
          })),
      ],
    };
  }

  return {
    ...base,
    dinheiroSistemaCentavos,
    porForma: [...porForma.values()],
  };
}

function serializarSessao(s, { cego = false, incluirConferencia = true } = {}) {
  if (!s) return null;
  return {
    id: s.id,
    status: s.status,
    caixaId: s.caixaId,
    caixaNome: s.caixa?.nome ?? null,
    abertoPorUsuarioId: s.abertoPorUsuarioId,
    abertoPorNome: s.abertoPor?.nome ?? null,
    abertoEm: s.abertoEm,
    fundoAberturaCentavos: s.fundoAberturaCentavos,
    observacaoAbertura: s.observacaoAbertura,
    fechadoPorUsuarioId: s.fechadoPorUsuarioId,
    fechadoPorNome: s.fechadoPor?.nome ?? null,
    fechadoEm: s.fechadoEm,
    observacaoFechamento: s.observacaoFechamento,
    resumo: montarResumo(s, { cego: cego && s.status === 'ABERTO' }),
    conferencia:
      incluirConferencia && s.status === 'FECHADO'
        ? (s.conferencia ?? []).map(serializarConferencia)
        : undefined,
  };
}

const includeSessao = {
  caixa: true,
  abertoPor: { select: { id: true, nome: true, login: true } },
  fechadoPor: { select: { id: true, nome: true, login: true } },
  movimentos: {
    orderBy: { id: 'desc' },
    include: { usuario: { select: { id: true, nome: true } } },
  },
  pagamentos: {
    include: { formaPagamento: true },
    orderBy: { id: 'asc' },
  },
  conferencia: {
    include: { formaPagamento: true },
    orderBy: { id: 'asc' },
  },
};

/** Garante ao menos Caixa 1 e Caixa 2 ativos. */
export async function garantirCaixasPadrao() {
  const qtd = await prisma.caixa.count();
  if (qtd > 0) return;
  await prisma.caixa.createMany({
    data: [
      { nome: 'Caixa 1', ordem: 1 },
      { nome: 'Caixa 2', ordem: 2 },
    ],
  });
}

export async function listarCaixas({ todas = false } = {}) {
  await garantirCaixasPadrao();
  const where = todas ? {} : { status: true };
  const lista = await prisma.caixa.findMany({
    where,
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
    include: {
      sessoes: {
        where: { status: 'ABERTO' },
        take: 1,
        orderBy: { id: 'desc' },
        include: {
          abertoPor: { select: { id: true, nome: true } },
        },
      },
    },
  });
  return lista.map(serializarCaixa);
}

export async function criarCaixa(body = {}) {
  const nome = String(body.nome ?? '').trim();
  if (nome.length < 2) throw erroHttp(400, 'Nome deve ter pelo menos 2 caracteres');
  const ordem = Number.isSafeInteger(Number(body.ordem))
    ? Number(body.ordem)
    : (await prisma.caixa.count()) + 1;
  const c = await prisma.caixa.create({
    data: { nome, ordem, status: true },
    include: { sessoes: { where: { status: 'ABERTO' }, take: 1 } },
  });
  return serializarCaixa(c);
}

export async function atualizarCaixa(id, body = {}) {
  const atual = await prisma.caixa.findUnique({ where: { id } });
  if (!atual) throw erroHttp(404, 'Caixa não encontrado');
  const data = {};
  if (body.nome !== undefined) {
    const nome = String(body.nome ?? '').trim();
    if (nome.length < 2) throw erroHttp(400, 'Nome inválido');
    data.nome = nome;
  }
  if (body.status !== undefined) data.status = Boolean(body.status);
  if (body.ordem !== undefined) {
    const ordem = Number(body.ordem);
    if (!Number.isSafeInteger(ordem)) throw erroHttp(400, 'ordem inválida');
    data.ordem = ordem;
  }
  const c = await prisma.caixa.update({
    where: { id },
    data,
    include: {
      sessoes: {
        where: { status: 'ABERTO' },
        take: 1,
        include: { abertoPor: { select: { id: true, nome: true } } },
      },
    },
  });
  return serializarCaixa(c);
}

export async function abrirSessao(caixaId, body = {}) {
  const caixa = await prisma.caixa.findUnique({ where: { id: caixaId } });
  if (!caixa || !caixa.status) throw erroHttp(404, 'Caixa não encontrado');

  const aberta = await prisma.caixaSessao.findFirst({
    where: { caixaId, status: 'ABERTO' },
  });
  if (aberta) {
    throw erroHttp(409, 'Este caixa já possui uma sessão aberta');
  }

  const usuario = await garantirUsuario(body.usuarioId);

  const turnoDoUsuario = await prisma.caixaSessao.findFirst({
    where: { abertoPorUsuarioId: usuario.id, status: 'ABERTO' },
    include: { caixa: true },
  });
  if (turnoDoUsuario) {
    throw erroHttp(
      409,
      `Este operador já tem turno aberto em ${turnoDoUsuario.caixa?.nome ?? 'outro caixa'}. Feche ou continue esse turno.`,
    );
  }

  const fundo = Number(body.fundoAberturaCentavos ?? body.fundoCentavos ?? 0);
  if (!Number.isSafeInteger(fundo) || fundo < 0) {
    throw erroHttp(400, 'fundoAberturaCentavos inválido');
  }

  const sessao = await prisma.caixaSessao.create({
    data: {
      caixaId,
      status: 'ABERTO',
      abertoPorUsuarioId: usuario.id,
      fundoAberturaCentavos: fundo,
      observacaoAbertura:
        body.observacao === undefined || body.observacao === null
          ? null
          : String(body.observacao).trim() || null,
    },
    include: includeSessao,
  });
  return serializarSessao(sessao);
}

/** Turno aberto do operador (0 ou 1). */
export async function buscarTurnoDoUsuario(usuarioId) {
  const usuario = await garantirUsuario(usuarioId);
  const s = await prisma.caixaSessao.findFirst({
    where: { abertoPorUsuarioId: usuario.id, status: 'ABERTO' },
    include: includeSessao,
  });
  return s ? serializarSessao(s) : null;
}

export async function listarSessoes({
  status,
  caixaId,
  usuarioId,
  limite = 50,
} = {}) {
  const where = {};
  if (status) where.status = String(status).toUpperCase();
  if (caixaId != null) {
    const id = Number(caixaId);
    if (!Number.isFinite(id)) throw erroHttp(400, 'caixaId inválido');
    where.caixaId = id;
  }
  if (usuarioId != null && usuarioId !== '') {
    const id = Number(usuarioId);
    if (!Number.isFinite(id)) throw erroHttp(400, 'usuarioId inválido');
    where.abertoPorUsuarioId = id;
  }
  const lista = await prisma.caixaSessao.findMany({
    where,
    orderBy: { id: 'desc' },
    take: Math.min(200, Math.max(1, Number(limite) || 50)),
    include: includeSessao,
  });
  return lista.map((s) => serializarSessao(s));
}

export async function buscarSessao(id, { cego = false } = {}) {
  const s = await prisma.caixaSessao.findUnique({
    where: { id },
    include: includeSessao,
  });
  return serializarSessao(s, { cego });
}

export async function registrarMovimento(sessaoId, body = {}) {
  const sessao = await prisma.caixaSessao.findUnique({ where: { id: sessaoId } });
  if (!sessao) throw erroHttp(404, 'Sessão de caixa não encontrada');
  if (sessao.status !== 'ABERTO') {
    throw erroHttp(400, 'Sessão de caixa não está aberta');
  }

  const tipo = String(body.tipo ?? '').toUpperCase();
  if (!TIPOS_MOV.has(tipo)) {
    throw erroHttp(400, 'tipo inválido (SANGRIA, SUPRIMENTO ou DESPESA)');
  }
  const valor = Number(body.valorCentavos);
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    throw erroHttp(400, 'valorCentavos inválido');
  }
  const usuario = await garantirUsuario(body.usuarioId);
  const motivo =
    body.motivo === undefined || body.motivo === null
      ? null
      : String(body.motivo).trim() || null;
  if ((tipo === 'SANGRIA' || tipo === 'DESPESA') && !motivo) {
    throw erroHttp(400, 'Informe o motivo');
  }

  await prisma.caixaMovimento.create({
    data: {
      sessaoId,
      tipo,
      valorCentavos: valor,
      motivo,
      usuarioId: usuario.id,
    },
  });

  return buscarSessao(sessaoId);
}

/**
 * Fecha com conferência cega.
 * Body.contagens: [{ rotulo?: 'DINHEIRO'|codigo, formaPagamentoId?, valorInformadoCentavos }]
 * O cliente NÃO recebe o esperado antes — só depois do fechamento.
 */
export async function fecharSessao(sessaoId, body = {}) {
  const sessao = await prisma.caixaSessao.findUnique({
    where: { id: sessaoId },
    include: includeSessao,
  });
  if (!sessao) throw erroHttp(404, 'Sessão de caixa não encontrada');
  if (sessao.status !== 'ABERTO') {
    throw erroHttp(400, 'Sessão já está fechada');
  }

  const usuario = await garantirUsuario(body.usuarioId);
  const contagens = Array.isArray(body.contagens) ? body.contagens : null;
  if (!contagens || contagens.length === 0) {
    throw erroHttp(400, 'Informe as contagens (conferência cega)');
  }

  const resumo = montarResumo(sessao, { cego: false });
  const esperadoPorRotulo = new Map();

  // Dinheiro (gaveta)
  esperadoPorRotulo.set('DINHEIRO', {
    rotulo: 'DINHEIRO',
    formaPagamentoId: null,
    valorSistema: resumo.dinheiroSistemaCentavos,
  });

  for (const f of resumo.porForma) {
    if (f.codigo === 'DINHEIRO' || f.permiteTroco) continue;
    esperadoPorRotulo.set(f.codigo, {
      rotulo: f.codigo,
      formaPagamentoId: f.formaPagamentoId,
      valorSistema: f.totalCentavos,
    });
  }

  const linhas = [];
  const vistos = new Set();

  for (const raw of contagens) {
    let rotulo = String(raw.rotulo ?? '').toUpperCase().trim();
    let formaPagamentoId =
      raw.formaPagamentoId != null ? Number(raw.formaPagamentoId) : null;

    if (!rotulo && Number.isFinite(formaPagamentoId)) {
      const forma = await prisma.formaPagamento.findUnique({
        where: { id: formaPagamentoId },
      });
      if (!forma) throw erroHttp(400, `formaPagamentoId ${formaPagamentoId} inválido`);
      rotulo = forma.codigo;
    }
    if (!rotulo) throw erroHttp(400, 'Contagem sem rotulo/formaPagamentoId');

    if (vistos.has(rotulo)) continue;
    vistos.add(rotulo);

    const informado = Number(raw.valorInformadoCentavos);
    if (!Number.isSafeInteger(informado) || informado < 0) {
      throw erroHttp(400, `valorInformadoCentavos inválido (${rotulo})`);
    }

    const esp = esperadoPorRotulo.get(rotulo) ?? {
      rotulo,
      formaPagamentoId: Number.isFinite(formaPagamentoId) ? formaPagamentoId : null,
      valorSistema: 0,
    };

    linhas.push({
      sessaoId,
      rotulo,
      formaPagamentoId: esp.formaPagamentoId,
      valorInformadoCentavos: informado,
      valorSistemaCentavos: esp.valorSistema,
      diferencaCentavos: informado - esp.valorSistema,
    });
    esperadoPorRotulo.delete(rotulo);
  }

  // Formas que o sistema tinha e o operador não informou → informado 0
  for (const esp of esperadoPorRotulo.values()) {
    linhas.push({
      sessaoId,
      rotulo: esp.rotulo,
      formaPagamentoId: esp.formaPagamentoId,
      valorInformadoCentavos: 0,
      valorSistemaCentavos: esp.valorSistema,
      diferencaCentavos: 0 - esp.valorSistema,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.caixaConferencia.createMany({ data: linhas });
    await tx.caixaSessao.update({
      where: { id: sessaoId },
      data: {
        status: 'FECHADO',
        fechadoPorUsuarioId: usuario.id,
        fechadoEm: new Date(),
        observacaoFechamento:
          body.observacao === undefined || body.observacao === null
            ? null
            : String(body.observacao).trim() || null,
      },
    });
  });

  return buscarSessao(sessaoId);
}

/** Valida sessão aberta para amarrar pagamento. */
export async function garantirSessaoAberta(sessaoId) {
  const id = Number(sessaoId);
  if (!Number.isFinite(id)) throw erroHttp(400, 'caixaSessaoId inválido');
  const s = await prisma.caixaSessao.findUnique({ where: { id } });
  if (!s) throw erroHttp(404, 'Sessão de caixa não encontrada');
  if (s.status !== 'ABERTO') throw erroHttp(400, 'Sessão de caixa não está aberta');
  return s;
}
