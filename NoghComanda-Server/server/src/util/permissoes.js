/**
 * Catálogo de permissões do operador (usuario PIN).
 * Conta do painel (e-mail) não usa isto — sempre full.
 */

export const GRUPOS_PERMISSOES = [
  {
    id: 'app',
    titulo: 'Menu do Nogh Comanda (Client)',
    itens: [
      {
        chave: 'app.inicio',
        label: 'Início',
        menu: 'Início',
        descricao: 'Mostra o item Início no menu do Client',
      },
      {
        chave: 'app.vendas',
        label: 'Vendas',
        menu: 'Vendas',
        descricao: 'Mostra Vendas (lista e histórico) no menu',
      },
      {
        chave: 'app.pdv',
        label: 'PDV',
        menu: 'PDV',
        descricao: 'Mostra a aba PDV (caixa de duas colunas) no menu',
      },
      {
        chave: 'app.caixa',
        label: 'Caixa',
        menu: 'Caixa',
        descricao: 'Mostra Caixa no menu do Client',
      },
      {
        chave: 'app.catalogo',
        label: 'Catálogo',
        menu: 'Catálogo',
        descricao: 'Mostra Catálogo no menu do Client',
      },
    ],
  },
  {
    id: 'usuarios',
    titulo: 'Usuários',
    itens: [
      { chave: 'usuarios.ver', label: 'Visualizar usuários' },
      { chave: 'usuarios.criar', label: 'Criar usuário' },
      { chave: 'usuarios.editar', label: 'Editar usuário' },
      { chave: 'usuarios.excluir', label: 'Excluir / desativar usuário' },
      { chave: 'usuarios.trocar_senha', label: 'Trocar senha de usuários' },
    ],
  },
  {
    id: 'catalogo',
    titulo: 'Catálogo',
    itens: [
      { chave: 'catalogo.ver', label: 'Visualizar catálogo' },
      { chave: 'catalogo.criar', label: 'Criar produtos / categorias / extras' },
      { chave: 'catalogo.editar', label: 'Editar catálogo' },
      { chave: 'catalogo.excluir', label: 'Excluir itens do catálogo' },
    ],
  },
  {
    id: 'caixa',
    titulo: 'Caixa',
    itens: [
      { chave: 'caixa.abrir', label: 'Abrir caixa' },
      { chave: 'caixa.fechar', label: 'Fechar o próprio turno' },
      { chave: 'caixa.fechar_forcado', label: 'Fechar turno de outro (admin)' },
      { chave: 'caixa.movimentos', label: 'Sangria / suprimento / despesa' },
      { chave: 'caixa.ver_admin', label: 'Ver todos os terminais e histórico' },
    ],
  },
  {
    id: 'vendas',
    titulo: 'Vendas',
    itens: [
      { chave: 'vendas.abrir', label: 'Abrir venda' },
      { chave: 'vendas.editar', label: 'Editar venda (itens, taxas)' },
      { chave: 'vendas.cancelar_item', label: 'Cancelar item' },
      { chave: 'vendas.cancelar_venda', label: 'Cancelar venda' },
      { chave: 'vendas.pagar', label: 'Receber pagamento' },
      { chave: 'vendas.estornar_pagamento', label: 'Estornar pagamento' },
      { chave: 'vendas.ver_historico', label: 'Ver histórico de vendas' },
    ],
  },
  {
    id: 'estoque',
    titulo: 'Estoque',
    itens: [
      { chave: 'estoque.ver', label: 'Consultar saldo / painel' },
      {
        chave: 'estoque.perda',
        label: 'Lançar perda (cozinha — até o limite em R$)',
      },
      {
        chave: 'estoque.contar',
        label: 'Fazer contagem de inventário',
      },
      {
        chave: 'estoque.editar',
        label: 'Gerente: cadastro, entrada, fichas, fechar inventário, custos',
      },
    ],
  },
];

export const TODAS_CHAVES = GRUPOS_PERMISSOES.flatMap((g) =>
  g.itens.map((i) => i.chave),
);

const SET_CHAVES = new Set(TODAS_CHAVES);

export function defaultsOperador() {
  return [
    'app.inicio',
    'app.vendas',
    'app.pdv',
    'app.caixa',
    'app.catalogo',
    'caixa.abrir',
    'caixa.fechar',
    'caixa.movimentos',
    'catalogo.ver',
    'vendas.abrir',
    'vendas.editar',
    'vendas.cancelar_item',
    'vendas.pagar',
  ];
}

export function defaultsGerente() {
  return TODAS_CHAVES.filter((c) => c !== 'usuarios.excluir');
}

export function defaultsAdminLoja() {
  return [...TODAS_CHAVES];
}

export const PRESETS = [
  {
    id: 'operador',
    label: 'Operador',
    descricao: 'PDV, caixa próprio e vendas do dia a dia.',
    chaves: defaultsOperador(),
  },
  {
    id: 'gerente',
    label: 'Gerente',
    descricao: 'Catálogo, caixa admin e vendas avançadas (sem excluir usuários).',
    chaves: defaultsGerente(),
  },
  {
    id: 'admin_loja',
    label: 'Admin loja',
    descricao: 'Todas as permissões do operador.',
    chaves: defaultsAdminLoja(),
  },
];

/**
 * Aceita array de chaves, objeto { chave: true } ou JSON string.
 * Retorna objeto só com chaves válidas = true.
 */
export function normalizarPermissoes(raw, { fallbackOperador = true } = {}) {
  let mapa = {};

  if (raw == null || raw === '') {
    mapa = {};
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return normalizarPermissoes(parsed, { fallbackOperador });
    } catch {
      mapa = {};
    }
  } else if (Array.isArray(raw)) {
    for (const c of raw) {
      if (typeof c === 'string' && SET_CHAVES.has(c)) mapa[c] = true;
    }
  } else if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (SET_CHAVES.has(k) && v) mapa[k] = true;
    }
  }

  const chaves = Object.keys(mapa).filter((k) => mapa[k]);
  if (chaves.length === 0 && fallbackOperador) {
    for (const c of defaultsOperador()) mapa[c] = true;
  }
  return mapa;
}

/** Objeto → JSON para gravar no banco. */
export function permissoesParaJson(raw, opts) {
  return JSON.stringify(normalizarPermissoes(raw, opts));
}

/** Objeto ou string do banco → lista de chaves ativas. */
export function permissoesParaLista(raw) {
  const mapa = normalizarPermissoes(raw, { fallbackOperador: true });
  return TODAS_CHAVES.filter((c) => mapa[c]);
}

export function temPermissao(usuarioOuLista, chave) {
  if (!SET_CHAVES.has(chave)) return false;
  if (Array.isArray(usuarioOuLista)) return usuarioOuLista.includes(chave);
  if (usuarioOuLista && typeof usuarioOuLista === 'object') {
    if (Array.isArray(usuarioOuLista.permissoes)) {
      return usuarioOuLista.permissoes.includes(chave);
    }
    if (typeof usuarioOuLista.permissoes === 'string') {
      return permissoesParaLista(usuarioOuLista.permissoes).includes(chave);
    }
  }
  return false;
}

/** Payload para GET /usuarios/permissoes */
export function catalogoPermissoesApi() {
  return {
    grupos: GRUPOS_PERMISSOES,
    chaves: TODAS_CHAVES,
    presets: PRESETS,
  };
}
