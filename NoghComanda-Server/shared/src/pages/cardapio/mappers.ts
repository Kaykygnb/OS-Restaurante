import type { CategoriaApi } from '../../api/cardapio/categorias'
import type { ExtraApi, TamanhoExtraApi } from '../../api/cardapio/extras'
import type { GrupoExtraApi } from '../../api/cardapio/grupos-extras'
import { urlFotoProduto } from '../../api/cardapio/imagens'
import type { ProdutoApi, TamanhoApi } from '../../api/cardapio/produtos'
import type {
  Adicional,
  Categoria,
  GrupoExtras,
  Item,
  Tamanho,
  TipoExtra,
} from './tipos'

export function categoriaDaApi(
  api: CategoriaApi,
  itens: Item[] = [],
): Categoria {
  return {
    id: String(api.id),
    nome: api.nome,
    ordem: api.ordem,
    pausado: !api.status,
    tamanhosPadrao: Array.isArray(api.tamanhosPadrao) ? api.tamanhosPadrao : [],
    itens,
  }
}

export function tamanhoDaApi(api: TamanhoApi): Tamanho {
  return {
    id: String(api.id),
    nome: api.nome,
    codigo: api.codigo,
    codigoBarras: api.codigoBarras,
    custoMedioCentavos: api.custoMedioCentavos,
    precoCentavos: api.precoCentavos,
    pausado: !api.status,
  }
}

export function produtoDaApi(api: ProdutoApi): Item {
  const composicao = (api.composicao ?? []).map((c) => ({
    id: String(c.id),
    tamanhoId: String(c.tamanhoId),
    itemProdutoId: String(c.itemProdutoId),
    quantidade: c.quantidade,
    nomeProduto: c.nomeProduto ?? 'Item',
    nomeTamanho: c.nomeTamanho ?? '',
    precoCentavos: c.precoCentavos,
  }))
  return {
    id: String(api.id),
    nome: api.nome,
    descricao: api.descricao ?? '',
    tipo: api.tipo === 'COMBO' ? 'combo' : 'item',
    modo: api.exigePreparo ? 'preparo' : 'pronto',
    imageUrl: api.imageUrl,
    fotoUrl: urlFotoProduto(api.imageUrl),
    pausado: !api.status,
    ncm: api.ncm ?? null,
    cest: api.cest ?? null,
    cfop: api.cfop ?? null,
    csosn: api.csosn ?? null,
    origem: api.origem ?? null,
    unidade: api.unidade ?? null,
    pisCofinsCst: api.pisCofinsCst ?? null,
    tamanhos: (api.tamanhos ?? []).map(tamanhoDaApi),
    composicao,
    somaSugestaoCentavos: api.somaSugestaoCentavos ?? 0,
    estoque: api.estoque
      ? {
          selo: api.estoque.selo,
          label: api.estoque.label,
          temFicha: Boolean(api.estoque.temFicha),
          saldoLabel: api.estoque.saldoLabel ?? null,
          vendasLabel: api.estoque.vendasLabel ?? null,
        }
      : { selo: 'sem_ficha', label: 'sem ficha', temFicha: false },
  }
}

export function tipoApiDoAba(aba: TipoExtra): 'ADICIONAL' | 'COMPLEMENTO' {
  return aba === 'complementos' ? 'COMPLEMENTO' : 'ADICIONAL'
}

export function tamanhoExtraDaApi(api: TamanhoExtraApi): Tamanho {
  return {
    id: String(api.id),
    nome: api.nome,
    codigo: api.codigo,
    codigoBarras: api.codigoBarras,
    custoMedioCentavos: api.custoMedioCentavos,
    precoCentavos: api.precoCentavos,
    pausado: !api.status,
  }
}

export function extraDaApi(api: ExtraApi): Adicional {
  return {
    id: String(api.id),
    nome: api.nome,
    descricao: api.descricao ?? '',
    imageUrl: api.imageUrl,
    fotoUrl: urlFotoProduto(api.imageUrl),
    pausado: !api.status,
    minEscolhas: api.minEscolhas,
    maxEscolhas: api.maxEscolhas,
    tamanhos: (api.tamanhos ?? []).map(tamanhoExtraDaApi),
  }
}

export function grupoDaApi(api: GrupoExtraApi): GrupoExtras {
  return {
    id: String(api.id),
    nome: api.nome,
    pausado: !api.status,
    minEscolhas: api.minEscolhas,
    maxEscolhas: api.maxEscolhas,
    tamanhosPadrao: Array.isArray(api.tamanhosPadrao) ? api.tamanhosPadrao : [],
    categoriaIds: (api.categoriaIds ?? []).map(String),
    exclusoesProdutoIds: (api.exclusoesProdutoIds ?? []).map(String),
    itens: (api.extras ?? []).map(extraDaApi),
  }
}
