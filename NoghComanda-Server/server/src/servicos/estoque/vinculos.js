/**
 * //@ts-check
 * Pipeline Catálogo ↔ Estoque.
 *
 * * Revenda (Coca, água…): 1 tamanho do cardápio → 1 item REVENDA + ficha 1:1
 * * Prato (X-Burguer): ficha com vários insumos — item de estoque ≠ produto
 * * Nunca deixar “duas Cocacs” órfãs: criar OU vincular ao existente
 */

import { prisma } from '../../db.js'
import { normalizarNome } from './crud.js'
import { MILESIMOS_POR_UNIDADE } from './numeros.js'

function erroHttp(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

/**
 * Status de estoque de um tamanho do cardápio.
 * @param {number} tamanhoId
 */
export async function statusEstoqueTamanho(tamanhoId) {
  const tam = await prisma.tamanho.findUnique({
    where: { id: Number(tamanhoId) },
    include: {
      produto: { include: { categoria: true } },
    },
  })
  if (!tam) throw erroHttp(404, 'Tamanho não encontrado')

  const ficha = await prisma.fichaTecnica.findFirst({
    where: { tamanhoId: tam.id, ativa: true },
    include: {
      itens: { include: { itemEstoque: { include: { conversoes: true } } } },
    },
    orderBy: { versao: 'desc' },
  })

  const linhas = ficha?.itens || []
  const itemPrincipal =
    linhas.length === 1 ? linhas[0].itemEstoque : null
  const ehRevendaSimples =
    Boolean(itemPrincipal) &&
    itemPrincipal.tipo === 'REVENDA' &&
    linhas[0].quantidade === MILESIMOS_POR_UNIDADE &&
    (linhas[0].fatorPerdaPct || 0) === 0

  return {
    tamanhoId: tam.id,
    tamanhoNome: tam.nome,
    produtoId: tam.produtoId,
    produtoNome: tam.produto.nome,
    categoriaNome: tam.produto.categoria?.nome || null,
    exigePreparo: tam.produto.exigePreparo,
    temFicha: Boolean(ficha),
    fichaId: ficha?.id ?? null,
    fichaVersao: ficha?.versao ?? null,
    /** * Pronto pro PDV baixar estoque */
    estoqueOk: Boolean(ficha) && linhas.length > 0,
    modo: !ficha
      ? 'sem_ficha'
      : ehRevendaSimples
        ? 'revenda'
        : 'receita',
    itemEstoque: itemPrincipal
      ? {
          id: itemPrincipal.id,
          nome: itemPrincipal.nome,
          tipo: itemPrincipal.tipo,
          saldoAtual: itemPrincipal.saldoAtual,
          custoMedioAtual: itemPrincipal.custoMedioAtual,
          unidadeBase: itemPrincipal.unidadeBase,
          conversoes: itemPrincipal.conversoes,
        }
      : null,
    ingredientes: linhas.map((l) => ({
      itemEstoqueId: l.itemEstoqueId,
      nome: l.itemEstoque.nome,
      quantidade: l.quantidade,
      fatorPerdaPct: l.fatorPerdaPct,
      tipo: l.itemEstoque.tipo,
    })),
  }
}

/**
 * Sugere itens de estoque parecidos com o nome do produto (vincular em vez de duplicar).
 */
export async function sugerirItensParaVinculo(nomeProduto, { limite = 8 } = {}) {
  const alvo = normalizarNome(nomeProduto)
  if (!alvo) return []

  const ativos = await prisma.itemEstoque.findMany({
    where: { ativo: true },
    include: { conversoes: true },
    orderBy: { nome: 'asc' },
    take: 200,
  })

  const scored = ativos
    .map((i) => {
      const n = normalizarNome(i.nome)
      let score = 0
      if (n === alvo) score = 100
      else if (n.includes(alvo) || alvo.includes(n)) score = 80
      else {
        // * tokens em comum (coca, lata…)
        const ta = new Set(alvo.split(/\s+/).filter(Boolean))
        const ti = n.split(/\s+/).filter(Boolean)
        const hit = ti.filter((t) => ta.has(t)).length
        if (hit > 0) score = 40 + hit * 15
      }
      return { item: i, score }
    })
    .filter((x) => x.score >= 40)
    .sort((a, b) => b.score - a.score)
    .slice(0, limite)

  return scored.map(({ item, score }) => ({
    id: item.id,
    nome: item.nome,
    tipo: item.tipo,
    unidadeBase: item.unidadeBase,
    saldoAtual: item.saldoAtual,
    custoMedioAtual: item.custoMedioAtual,
    conversoes: item.conversoes,
    score,
  }))
}

/**
 * Liga tamanho do cardápio a um item de estoque (cria se precisar) + ficha 1:1.
 *
 * @param {object} p
 * @param {number} p.tamanhoId
 * @param {number|null} [p.itemEstoqueId] — se null, cria REVENDA
 * @param {string|null} [p.nome]
 * @param {boolean} [p.substituir] — se já tem ficha, cria nova versão 1:1
 */
export async function vincularRevendaAoTamanho(p) {
  const tamanhoId = Number(p.tamanhoId)
  const tam = await prisma.tamanho.findUnique({
    where: { id: tamanhoId },
    include: { produto: true },
  })
  if (!tam) throw erroHttp(404, 'Tamanho do cardápio não encontrado')

  const nomeItem = String(
    p.nome || `${tam.produto.nome}${tam.nome && tam.nome !== 'Único' ? ` ${tam.nome}` : ''}`,
  ).trim()

  return prisma.$transaction(async (tx) => {
    let itemId = p.itemEstoqueId != null ? Number(p.itemEstoqueId) : null
    let itemCriado = false

    if (itemId) {
      const existe = await tx.itemEstoque.findUnique({ where: { id: itemId } })
      if (!existe || !existe.ativo) {
        throw erroHttp(404, 'Item de estoque não encontrado ou inativo')
      }
    } else {
      // * Evita duplicar: se já existe ativo com mesmo nome normalizado, reusa
      const ativos = await tx.itemEstoque.findMany({ where: { ativo: true } })
      const igual = ativos.find(
        (i) => normalizarNome(i.nome) === normalizarNome(nomeItem),
      )
      if (igual) {
        itemId = igual.id
      } else {
        const criado = await tx.itemEstoque.create({
          data: {
            nome: nomeItem,
            tipo: 'REVENDA',
            unidadeBase: 'UN',
            ativo: true,
            ean: tam.codigoBarras || null,
          },
        })
        itemId = criado.id
        itemCriado = true
      }
    }

    const atual = await tx.fichaTecnica.findFirst({
      where: { tamanhoId, ativa: true },
      orderBy: { versao: 'desc' },
    })

    if (atual && !p.substituir) {
      // * Já tem ficha — só atualiza se for pedido explícito; senão devolve status
      const comItens = await tx.fichaTecnica.findUnique({
        where: { id: atual.id },
        include: { itens: { include: { itemEstoque: true } } },
      })
      return {
        ok: true,
        jaExistia: true,
        itemCriado: false,
        itemEstoqueId: comItens?.itens[0]?.itemEstoqueId ?? itemId,
        ficha: comItens,
        mensagem:
          'Este produto já tem ficha. Use substituir=true para trocar pelo vínculo 1:1.',
      }
    }

    if (atual) {
      await tx.fichaTecnica.update({
        where: { id: atual.id },
        data: { ativa: false },
      })
    }

    const versao = (atual?.versao || 0) + 1
    const ficha = await tx.fichaTecnica.create({
      data: {
        tamanhoId,
        versao,
        ativa: true,
        itens: {
          create: {
            itemEstoqueId: itemId,
            quantidade: MILESIMOS_POR_UNIDADE,
            fatorPerdaPct: 0,
          },
        },
      },
      include: { itens: { include: { itemEstoque: true } } },
    })

    return {
      ok: true,
      jaExistia: false,
      itemCriado,
      itemEstoqueId: itemId,
      ficha,
      mensagem: itemCriado
        ? `Item de estoque "${nomeItem}" criado e ligado à venda.`
        : `Produto ligado ao estoque existente.`,
    }
  })
}

/**
 * Mapa produtoId → status resumido (para selos na lista do catálogo).
 */
export async function statusEstoquePorProdutos(produtoIds = []) {
  const ids = [...new Set(produtoIds.map(Number).filter((n) => n > 0))]
  if (!ids.length) return {}

  const tamanhos = await prisma.tamanho.findMany({
    where: { produtoId: { in: ids }, status: true },
    select: { id: true, produtoId: true },
  })
  const tamanhoIds = tamanhos.map((t) => t.id)
  const fichas = await prisma.fichaTecnica.findMany({
    where: { tamanhoId: { in: tamanhoIds }, ativa: true },
    include: { itens: { include: { itemEstoque: true } } },
  })
  const fichaPorTamanho = new Map(fichas.map((f) => [f.tamanhoId, f]))

  /** @type {Record<number, object>} */
  const out = {}
  for (const pid of ids) {
    const tams = tamanhos.filter((t) => t.produtoId === pid)
    if (!tams.length) {
      out[pid] = { selo: 'sem_tamanho', label: 'sem tamanho', temFicha: false }
      continue
    }
    let comFicha = 0
    let revenda = 0
    for (const t of tams) {
      const f = fichaPorTamanho.get(t.id)
      if (!f) continue
      comFicha += 1
      if (
        f.itens.length === 1 &&
        f.itens[0].itemEstoque.tipo === 'REVENDA' &&
        f.itens[0].quantidade === MILESIMOS_POR_UNIDADE
      ) {
        revenda += 1
      }
    }
    if (comFicha === 0) {
      out[pid] = { selo: 'sem_ficha', label: 'sem ficha', temFicha: false }
    } else if (comFicha < tams.length) {
      out[pid] = {
        selo: 'parcial',
        label: 'ficha parcial',
        temFicha: true,
        comFicha,
        totalTamanhos: tams.length,
      }
    } else if (revenda === tams.length) {
      out[pid] = { selo: 'estoque_ok', label: 'estoque ok', temFicha: true }
    } else {
      out[pid] = { selo: 'com_ficha', label: 'com ficha', temFicha: true }
    }
  }
  return out
}

/**
 * Onde este item de estoque é usado (fichas ativas → produtos do cardápio).
 */
export async function usosDoItemEstoque(itemId) {
  const linhas = await prisma.fichaItem.findMany({
    where: {
      itemEstoqueId: Number(itemId),
      ficha: { ativa: true },
    },
    include: {
      ficha: true,
    },
  })

  const usos = []
  for (const l of linhas) {
    const f = l.ficha
    if (f.tamanhoId) {
      const tam = await prisma.tamanho.findUnique({
        where: { id: f.tamanhoId },
        include: { produto: { include: { categoria: true } } },
      })
      if (tam) {
        usos.push({
          tipo: 'produto',
          tamanhoId: tam.id,
          tamanhoNome: tam.nome,
          produtoId: tam.produtoId,
          produtoNome: tam.produto.nome,
          categoriaNome: tam.produto.categoria?.nome,
          fichaId: f.id,
          fichaVersao: f.versao,
        })
      }
    } else if (f.tamanhoExtraId) {
      const te = await prisma.tamanhoExtra.findUnique({
        where: { id: f.tamanhoExtraId },
        include: { extra: true },
      })
      if (te) {
        usos.push({
          tipo: 'adicional',
          tamanhoExtraId: te.id,
          extraNome: te.extra.nome,
          tamanhoNome: te.nome,
          fichaId: f.id,
          fichaVersao: f.versao,
        })
      }
    } else if (f.preparoItemId) {
      usos.push({
        tipo: 'preparo',
        preparoItemId: f.preparoItemId,
        fichaId: f.id,
        fichaVersao: f.versao,
      })
    }
  }
  return usos
}
