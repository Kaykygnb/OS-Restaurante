/**
 * //@ts-check
 * Testes de integração do EstoqueService (§9) — SQLite de teste.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaClient } from '@prisma/client'
import {
  baixarVenda,
  estornarVenda,
  entrada,
  explodirFicha,
  fecharInventario,
  produzir,
  recalcularSaldos,
  MILESIMOS_POR_UNIDADE,
} from './estoqueService.js'
import { centavosParaMicroPorUnidade, comPerda } from './numeros.js'
import { importarXml, parseXmlNfe } from './nfeEntrada.js'

const prisma = new PrismaClient()

beforeAll(async () => {
  // * PRAGMA journal_mode devolve linha — usar queryRaw, não executeRaw
  await prisma.$queryRawUnsafe('PRAGMA journal_mode=WAL')
  await prisma.$queryRawUnsafe('PRAGMA busy_timeout=5000')
})

afterAll(async () => {
  await prisma.$disconnect()
})

beforeEach(async () => {
  // * Limpa tabelas de estoque (ordem por FK)
  await prisma.estoqueAlerta.deleteMany()
  await prisma.estoqueMovimento.deleteMany()
  await prisma.inventarioItem.deleteMany()
  await prisma.inventario.deleteMany()
  await prisma.fichaItem.deleteMany()
  await prisma.pedidoItem.updateMany({ data: { fichaVersaoId: null } })
  await prisma.fichaTecnica.deleteMany()
  await prisma.fornecedorItemVinculo.deleteMany()
  await prisma.nfeEntrada.deleteMany()
  await prisma.fornecedor.deleteMany()
  await prisma.unidadeConversao.deleteMany()
  await prisma.itemEstoque.deleteMany()
})

describe('baixa / ficha / estorno', () => {
  it('baixa 2 latas e grava cmv', async () => {
    const coca = await prisma.itemEstoque.create({
      data: {
        nome: 'Coca lata',
        tipo: 'REVENDA',
        unidadeBase: 'UN',
        custoMedioAtual: centavosParaMicroPorUnidade(250),
        saldoAtual: 10 * MILESIMOS_POR_UNIDADE,
      },
    })
    // * Cardápio mínimo: categoria → produto → tamanho + ficha 1:1
    const cat = await prisma.categoria.create({
      data: { nome: `__est_cat_${Date.now()}` },
    })
    const prod = await prisma.produto.create({
      data: {
        nome: 'Coca',
        categoriaId: cat.id,
        tipo: 'ITEM',
        exigePreparo: false,
      },
    })
    const tam = await prisma.tamanho.create({
      data: {
        nome: 'Lata',
        precoCentavos: 500,
        codigo: `T${Date.now()}`,
        produtoId: prod.id,
      },
    })
    await prisma.fichaTecnica.create({
      data: {
        tamanhoId: tam.id,
        versao: 1,
        ativa: true,
        itens: {
          create: [
            {
              itemEstoqueId: coca.id,
              quantidade: MILESIMOS_POR_UNIDADE,
              fatorPerdaPct: 0,
            },
          ],
        },
      },
    })

    const venda = await prisma.venda.create({
      data: {
        codigo: `V${Date.now()}`,
        tipo: 'BALCAO',
        status: 'ABERTA',
      },
    })
    const pedido = await prisma.pedido.create({
      data: {
        codigo: `P${Date.now()}`,
        status: 'RECEBIDO',
        vendaId: venda.id,
        itens: {
          create: {
            nomeProduto: 'Coca',
            nomeTamanho: 'Lata',
            precoCentavos: 500,
            quantidade: 2,
            produtoId: prod.id,
            tamanhoId: tam.id,
          },
        },
      },
      include: { itens: true },
    })
    const item = pedido.itens[0]

    await prisma.$transaction((tx) =>
      baixarVenda(tx, {
        pedidoItemId: item.id,
        tamanhoId: tam.id,
        quantidade: 2,
        extras: [],
      }),
    )

    const itemAtual = await prisma.pedidoItem.findUnique({
      where: { id: item.id },
    })
    expect(itemAtual.cmvCentavos).toBe(500) // * 2 × 250
    const coca2 = await prisma.itemEstoque.findUnique({ where: { id: coca.id } })
    expect(coca2.saldoAtual).toBe(8 * MILESIMOS_POR_UNIDADE)
  })

  it('explodirFicha aplica perda 20%', async () => {
    const picanha = await prisma.itemEstoque.create({
      data: {
        nome: 'Picanha',
        tipo: 'INSUMO',
        unidadeBase: 'G',
        custoMedioAtual: 0,
      },
    })
    const cat = await prisma.categoria.create({
      data: { nome: `__est_pic_${Date.now()}` },
    })
    const prod = await prisma.produto.create({
      data: { nome: 'Picanha', categoriaId: cat.id },
    })
    const tam = await prisma.tamanho.create({
      data: {
        nome: 'Porção',
        precoCentavos: 5000,
        codigo: `TP${Date.now()}`,
        produtoId: prod.id,
      },
    })
    await prisma.fichaTecnica.create({
      data: {
        tamanhoId: tam.id,
        versao: 1,
        ativa: true,
        itens: {
          create: {
            itemEstoqueId: picanha.id,
            quantidade: 200_000,
            fatorPerdaPct: 2000,
          },
        },
      },
    })

    const { linhas } = await prisma.$transaction((tx) =>
      explodirFicha(tx, { tamanhoId: tam.id, quantidade: 1, extras: [] }),
    )
    expect(linhas[0].quantidade).toBe(comPerda(200_000, 2000))
  })

  it('estorno devolve quantidade e liga estornoDeId', async () => {
    const item = await prisma.itemEstoque.create({
      data: {
        nome: 'Item',
        tipo: 'REVENDA',
        unidadeBase: 'UN',
        saldoAtual: 5 * MILESIMOS_POR_UNIDADE,
        custoMedioAtual: centavosParaMicroPorUnidade(100),
      },
    })
    await prisma.$transaction(async (tx) => {
      await tx.estoqueMovimento.create({
        data: {
          itemId: item.id,
          tipo: 'BAIXA_VENDA',
          quantidade: -2000,
          custoUnitMicro: item.custoMedioAtual,
          custoTotalCentavos: -200,
          origemTipo: 'PEDIDO_ITEM',
          origemId: 999001,
        },
      })
      await tx.itemEstoque.update({
        where: { id: item.id },
        data: { saldoAtual: 3 * MILESIMOS_POR_UNIDADE },
      })
    })

    await prisma.$transaction((tx) =>
      estornarVenda(tx, { pedidoItemId: 999001, motivo: 'teste' }),
    )

    const movs = await prisma.estoqueMovimento.findMany({
      where: { itemId: item.id },
      orderBy: { id: 'asc' },
    })
    expect(movs).toHaveLength(2)
    expect(movs[1].tipo).toBe('ESTORNO_VENDA')
    expect(movs[1].estornoDeId).toBe(movs[0].id)
    expect(movs[1].quantidade).toBe(2000)
  })

  it('idempotência: segunda baixa não duplica', async () => {
    const item = await prisma.itemEstoque.create({
      data: {
        nome: 'X',
        tipo: 'REVENDA',
        unidadeBase: 'UN',
        saldoAtual: 10 * MILESIMOS_POR_UNIDADE,
        custoMedioAtual: centavosParaMicroPorUnidade(100),
      },
    })
    const cat = await prisma.categoria.create({
      data: { nome: `__idemp_${Date.now()}` },
    })
    const prod = await prisma.produto.create({
      data: { nome: 'X', categoriaId: cat.id, exigePreparo: false },
    })
    const tam = await prisma.tamanho.create({
      data: {
        nome: 'U',
        precoCentavos: 100,
        codigo: `ID${Date.now()}`,
        produtoId: prod.id,
      },
    })
    await prisma.fichaTecnica.create({
      data: {
        tamanhoId: tam.id,
        versao: 1,
        ativa: true,
        itens: {
          create: {
            itemEstoqueId: item.id,
            quantidade: MILESIMOS_POR_UNIDADE,
          },
        },
      },
    })
    const venda = await prisma.venda.create({
      data: { codigo: `VI${Date.now()}`, tipo: 'BALCAO', status: 'ABERTA' },
    })
    const pedido = await prisma.pedido.create({
      data: {
        codigo: `PI${Date.now()}`,
        status: 'RECEBIDO',
        vendaId: venda.id,
        itens: {
          create: {
            nomeProduto: 'X',
            nomeTamanho: 'U',
            precoCentavos: 100,
            quantidade: 1,
            tamanhoId: tam.id,
          },
        },
      },
      include: { itens: true },
    })
    const pi = pedido.itens[0]
    await prisma.$transaction((tx) =>
      baixarVenda(tx, {
        pedidoItemId: pi.id,
        tamanhoId: tam.id,
        quantidade: 1,
        extras: [],
      }),
    )
    await prisma.$transaction((tx) =>
      baixarVenda(tx, {
        pedidoItemId: pi.id,
        tamanhoId: tam.id,
        quantidade: 1,
        extras: [],
      }),
    )
    const count = await prisma.estoqueMovimento.count({
      where: { origemId: pi.id, tipo: 'BAIXA_VENDA' },
    })
    expect(count).toBe(1)
  })
})

describe('inventário / produção / recalcular / nfe', () => {
  it('inventário 30→27 gera ajuste −3', async () => {
    const item = await prisma.itemEstoque.create({
      data: {
        nome: 'Y',
        tipo: 'INSUMO',
        unidadeBase: 'UN',
        saldoAtual: 30 * MILESIMOS_POR_UNIDADE,
        custoMedioAtual: centavosParaMicroPorUnidade(200),
      },
    })
    const inv = await prisma.inventario.create({
      data: {
        itens: {
          create: {
            itemId: item.id,
            saldoSistema: 30 * MILESIMOS_POR_UNIDADE,
            saldoContado: 27 * MILESIMOS_POR_UNIDADE,
          },
        },
      },
    })
    await prisma.$transaction((tx) =>
      fecharInventario(tx, { inventarioId: inv.id }),
    )
    const atual = await prisma.itemEstoque.findUnique({ where: { id: item.id } })
    expect(atual.saldoAtual).toBe(27 * MILESIMOS_POR_UNIDADE)
  })

  it('produção baixa insumos e entra preparo', async () => {
    const tomate = await prisma.itemEstoque.create({
      data: {
        nome: 'Tomate',
        tipo: 'INSUMO',
        unidadeBase: 'G',
        saldoAtual: 2_000_000,
        custoMedioAtual: centavosParaMicroPorUnidade(1),
      },
    })
    const molho = await prisma.itemEstoque.create({
      data: {
        nome: 'Molho',
        tipo: 'PREPARO',
        unidadeBase: 'G',
        saldoAtual: 0,
        custoMedioAtual: 0,
      },
    })
    await prisma.fichaTecnica.create({
      data: {
        preparoItemId: molho.id,
        versao: 1,
        ativa: true,
        itens: {
          create: {
            itemEstoqueId: tomate.id,
            quantidade: 500_000, // * 500 g por 1 un base (1000 milésimos? receita por unidade)
            fatorPerdaPct: 0,
          },
        },
      },
    })
    // * Produzir 1000 milésimos (= 1 unidade base) → baixa 500_000 g-milésimos
    await prisma.$transaction((tx) =>
      produzir(tx, {
        preparoItemId: molho.id,
        quantidadeMilesimos: MILESIMOS_POR_UNIDADE,
      }),
    )
    const t2 = await prisma.itemEstoque.findUnique({ where: { id: tomate.id } })
    const m2 = await prisma.itemEstoque.findUnique({ where: { id: molho.id } })
    expect(t2.saldoAtual).toBe(2_000_000 - 500_000)
    expect(m2.saldoAtual).toBe(MILESIMOS_POR_UNIDADE)
  })

  it('recalcularSaldos reproduz o cache', async () => {
    const item = await prisma.itemEstoque.create({
      data: {
        nome: 'Z',
        tipo: 'REVENDA',
        unidadeBase: 'UN',
        saldoAtual: 0,
        custoMedioAtual: 0,
      },
    })
    await prisma.$transaction(async (tx) => {
      await entrada(tx, {
        itemId: item.id,
        quantidadeUnidades: 10,
        custoUnitMicro: centavosParaMicroPorUnidade(300),
        origemId: 1,
      })
      await entrada(tx, {
        itemId: item.id,
        quantidadeUnidades: 20,
        custoUnitMicro: centavosParaMicroPorUnidade(360),
        origemId: 2,
      })
    })
    await prisma.itemEstoque.update({
      where: { id: item.id },
      data: { saldoAtual: 999, custoMedioAtual: 1 },
    })
    const [r] = await prisma.$transaction((tx) => recalcularSaldos(tx, item.id))
    expect(r.saldoAtual).toBe(30 * MILESIMOS_POR_UNIDADE)
    expect(r.custoMedioAtual).toBe(centavosParaMicroPorUnidade(340))
  })

  it('NF-e duplicada bloqueia', async () => {
    const xml = `<?xml version="1.0"?>
<nfeProc><protNFe><infProt><chNFe>12345678901234567890123456789012345678901234</chNFe></infProt></protNFe>
<NFe><infNFe Id="NFe12345678901234567890123456789012345678901234">
<emit><CNPJ>11222333000181</CNPJ><xNome>Forn Teste</xNome></emit>
<total><ICMSTot><vFrete>0.00</vFrete><vDesc>0.00</vDesc></ICMSTot></total>
<det nItem="1"><prod><cProd>ABC</cProd><cEAN/><xProd>Coca</xProd><uCom>UN</uCom><qCom>2.0000</qCom><vUnCom>3.00</vUnCom><vProd>6.00</vProd></prod></det>
</infNFe></NFe></nfeProc>`
    expect(parseXmlNfe(xml).chave).toHaveLength(44)
    await importarXml(xml)
    await prisma.nfeEntrada.updateMany({
      where: { chave: '12345678901234567890123456789012345678901234' },
      data: { status: 'CONFIRMADA' },
    })
    await expect(importarXml(xml)).rejects.toThrow(/já importada/i)
  })
})
