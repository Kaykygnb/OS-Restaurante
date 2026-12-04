/**
 * Fluxo de status do pedido por canal.
 * RECEBIDO (início) e FINALIZADO (fim) são obrigatórios.
 * CANCELADO nunca entra na lista — sempre disponível como saída.
 */

export const STATUS_FIXOS = {
  inicio: 'RECEBIDO',
  fim: 'FINALIZADO',
  cancelado: 'CANCELADO',
};

/** Etapas opcionais permitidas por canal (ordem canônica). */
export const OPCIONAIS_POR_CANAL = {
  MESA_BALCAO: ['PREPARO', 'PRONTO'],
  ENTREGA: ['PREPARO', 'PRONTO', 'EM_EXPEDICAO', 'SAIU', 'ENTREGUE'],
  RETIRADA: ['PREPARO', 'PRONTO', 'AGUARDANDO_RETIRADA'],
};

export const LABEL_STATUS = {
  RECEBIDO: 'Recebido',
  PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  EM_EXPEDICAO: 'Expedição',
  AGUARDANDO_RETIRADA: 'Aguardando retirada',
  SAIU: 'Saiu',
  ENTREGUE: 'Entregue',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
};

export const DEFAULTS = {
  fluxoMesaBalcao: ['RECEBIDO', 'PREPARO', 'PRONTO', 'FINALIZADO'],
  fluxoEntrega: [
    'RECEBIDO',
    'PREPARO',
    'PRONTO',
    'EM_EXPEDICAO',
    'SAIU',
    'ENTREGUE',
    'FINALIZADO',
  ],
  fluxoRetirada: [
    'RECEBIDO',
    'PREPARO',
    'PRONTO',
    'AGUARDANDO_RETIRADA',
    'FINALIZADO',
  ],
};

const CAMPOS_FLUXO = {
  fluxoMesaBalcao: 'MESA_BALCAO',
  fluxoEntrega: 'ENTREGA',
  fluxoRetirada: 'RETIRADA',
};

export function parseFluxo(raw, fallback) {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      /* ignore */
    }
  }
  return [...fallback];
}

/**
 * Valida e normaliza: RECEBIDO … FINALIZADO, só opcionais do canal, sem duplicata.
 * @returns {string[]}
 */
export function validarFluxo(canalKey, entrada) {
  const opcionais = OPCIONAIS_POR_CANAL[canalKey];
  if (!opcionais) throw Object.assign(new Error('Canal de fluxo inválido'), { status: 400 });

  let lista = Array.isArray(entrada) ? entrada.map((s) => String(s).toUpperCase()) : [];
  // Remove cancelado se alguém mandar
  lista = lista.filter((s) => s !== 'CANCELADO');

  if (lista[0] !== 'RECEBIDO') {
    lista = ['RECEBIDO', ...lista.filter((s) => s !== 'RECEBIDO')];
  }
  if (lista[lista.length - 1] !== 'FINALIZADO') {
    lista = [...lista.filter((s) => s !== 'FINALIZADO'), 'FINALIZADO'];
  }

  const meio = [];
  const vistos = new Set();
  for (const s of lista) {
    if (s === 'RECEBIDO' || s === 'FINALIZADO') continue;
    if (!opcionais.includes(s)) {
      const err = new Error(
        `Status "${s}" não é permitido neste canal. Use: ${opcionais.join(', ')}`,
      );
      err.status = 400;
      throw err;
    }
    if (vistos.has(s)) continue;
    vistos.add(s);
    meio.push(s);
  }

  // Ordena o meio pela ordem canônica do canal
  meio.sort((a, b) => opcionais.indexOf(a) - opcionais.indexOf(b));

  return ['RECEBIDO', ...meio, 'FINALIZADO'];
}

export function serializarFluxo(arr) {
  return JSON.stringify(arr);
}

export function fluxoDoTipoVenda(tipo, op) {
  if (tipo === 'ENTREGA') {
    return parseFluxo(op.fluxoEntrega, DEFAULTS.fluxoEntrega);
  }
  if (tipo === 'RETIRADA') {
    return parseFluxo(op.fluxoRetirada, DEFAULTS.fluxoRetirada);
  }
  // MESA, BALCAO, VENDA_RAPIDA
  return parseFluxo(op.fluxoMesaBalcao, DEFAULTS.fluxoMesaBalcao);
}

/** Próximos status a partir do fluxo linear + CANCELADO. */
export function proximosDoFluxo(fluxo, atual) {
  if (atual === 'CANCELADO' || atual === 'FINALIZADO') return [];
  const idx = fluxo.indexOf(atual);
  if (idx < 0) {
    // Status fora do fluxo atual (config mudou): só cancelar
    return ['CANCELADO'];
  }
  if (idx >= fluxo.length - 1) return [];
  return [fluxo[idx + 1], 'CANCELADO'];
}

/**
 * Status inicial ao enviar pedido.
 * Com pularPreparoNoDelivery em entrega/retirada: começa em PRONTO se existir,
 * senão no primeiro passo depois de RECEBIDO/PREPARO.
 */
export function statusInicialDoFluxo(tipo, op) {
  const fluxo = fluxoDoTipoVenda(tipo, op);
  if (
    op.pularPreparoNoDelivery &&
    (tipo === 'ENTREGA' || tipo === 'RETIRADA')
  ) {
    if (fluxo.includes('PRONTO')) return 'PRONTO';
    const semCozinha = fluxo.filter(
      (s) => s !== 'RECEBIDO' && s !== 'PREPARO',
    );
    return semCozinha[0] ?? 'FINALIZADO';
  }
  return 'RECEBIDO';
}

export function campoFluxoParaCanal(campo) {
  return CAMPOS_FLUXO[campo] ?? null;
}

export { CAMPOS_FLUXO };
