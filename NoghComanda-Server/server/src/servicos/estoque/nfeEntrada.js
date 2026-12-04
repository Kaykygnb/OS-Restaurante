/**
 * //@ts-check
 * Importação de XML de NF-e de compra → ENTRADA_NFE.
 *
 * * Chave duplicada bloqueia.
 * * Vínculo fornecedor+cProd sugere item e fator.
 * * Desconto e frete rateados proporcionalmente ao valor dos itens.
 */

import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { prisma } from '../../db.js'
import { registrarMovimento, MILESIMOS_POR_UNIDADE } from './estoqueService.js'
import { centavosParaMicroPorUnidade } from './numeros.js'
import { normalizarNome } from './crud.js'

function erroHttp(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

function soDigitos(v) {
  return String(v ?? '').replace(/\D/g, '')
}

function tag(xml, nome) {
  const m = new RegExp(`<${nome}[^>]*>([^<]*)</${nome}>`, 'i').exec(xml)
  return m ? m[1].trim() : ''
}

/**
 * Extrai emitente + produtos do XML (NFe/NFCe compra).
 * @param {string} xml
 */
export function parseXmlNfe(xml) {
  const texto = String(xml || '')
  const chave =
    soDigitos(tag(texto, 'chNFe')) ||
    soDigitos(
      (/Id="NFe(\d{44})"/i.exec(texto) || [])[1] || '',
    )
  if (chave.length !== 44) {
    throw erroHttp(400, 'XML sem chave de acesso (44 dígitos)')
  }

  const cnpj = soDigitos(tag(texto, 'CNPJ') || '')
  // * Primeiro CNPJ costuma ser o emitente dentro de <emit>
  const emitBlock = /<emit>([\s\S]*?)<\/emit>/i.exec(texto)?.[1] || ''
  const cnpjEmit = soDigitos(tag(emitBlock, 'CNPJ')) || cnpj
  const xNome = tag(emitBlock, 'xNome') || 'Fornecedor'

  const vFrete = Math.round(parseFloat(tag(texto, 'vFrete') || '0') * 100) || 0
  const vDesc = Math.round(parseFloat(tag(texto, 'vDesc') || '0') * 100) || 0
  const vNF = Math.round(parseFloat(tag(texto, 'vNF') || '0') * 100) || 0

  /** @type {Array<object>} */
  const produtos = []
  const dets = texto.match(/<det[\s\S]*?<\/det>/gi) || []
  for (const det of dets) {
    const prod = /<prod>([\s\S]*?)<\/prod>/i.exec(det)?.[1] || det
    const vProd = Math.round(parseFloat(tag(prod, 'vProd') || '0') * 100) || 0
    const qCom = parseFloat(tag(prod, 'qCom') || '0') || 0
    const vUnCom = Math.round(parseFloat(tag(prod, 'vUnCom') || '0') * 100) || 0
    produtos.push({
      cProd: tag(prod, 'cProd'),
      cEAN: tag(prod, 'cEAN') || null,
      xProd: tag(prod, 'xProd'),
      uCom: tag(prod, 'uCom'),
      qCom,
      vUnComCentavos: vUnCom,
      vProdCentavos: vProd,
    })
  }

  return {
    chave,
    emitente: { cnpj: cnpjEmit, razaoSocial: xNome },
    vFreteCentavos: vFrete,
    vDescCentavos: vDesc,
    vNFCentavos: vNF,
    produtos,
  }
}

/**
 * Sobe XML, cria/atualiza fornecedor, monta conferência com vínculos.
 */
export async function importarXml(xmlBruto, { pastaStorage } = {}) {
  const parsed = parseXmlNfe(xmlBruto)

  const existente = await prisma.nfeEntrada.findUnique({
    where: { chave: parsed.chave },
  })
  if (existente && existente.status === 'CONFIRMADA') {
    throw erroHttp(409, 'Nota já importada')
  }
  if (existente && existente.status === 'RASCUNHO') {
    // * Reabre conferência
  }

  let fornecedor = await prisma.fornecedor.findUnique({
    where: { cnpj: parsed.emitente.cnpj },
  })
  if (!fornecedor && parsed.emitente.cnpj.length === 14) {
    fornecedor = await prisma.fornecedor.create({
      data: {
        cnpj: parsed.emitente.cnpj,
        razaoSocial: parsed.emitente.razaoSocial,
      },
    })
  }

  const somaItens = parsed.produtos.reduce((s, p) => s + p.vProdCentavos, 0) || 1

  // * Itens ativos pra sugerir por nome parecido (quando não há vínculo salvo)
  const itensAtivos = await prisma.itemEstoque.findMany({
    where: { ativo: true },
    select: {
      id: true,
      nome: true,
      tipo: true,
      unidadeBase: true,
      saldoAtual: true,
      custoMedioAtual: true,
      ean: true,
    },
  })

  function sugerirPorNome(xProd, ean) {
    const alvo = normalizarNome(xProd)
    const eanDig = String(ean || '').replace(/\D/g, '')
    const scored = []
    for (const it of itensAtivos) {
      let score = 0
      if (eanDig && it.ean && String(it.ean).replace(/\D/g, '') === eanDig) {
        score = 100
      } else {
        const n = normalizarNome(it.nome)
        if (n === alvo) score = 95
        else if (n.includes(alvo) || alvo.includes(n)) score = 75
        else {
          const ta = new Set(alvo.split(/\s+/).filter((t) => t.length > 2))
          const hit = n.split(/\s+/).filter((t) => ta.has(t)).length
          if (hit > 0) score = 40 + hit * 12
        }
      }
      if (score >= 40) scored.push({ ...it, score })
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, 5)
  }

  const linhas = []
  for (const p of parsed.produtos) {
    let vinculo = null
    if (fornecedor) {
      vinculo = await prisma.fornecedorItemVinculo.findUnique({
        where: {
          fornecedorId_cprodFornecedor: {
            fornecedorId: fornecedor.id,
            cprodFornecedor: p.cProd,
          },
        },
        include: { item: true },
      })
    }
    // * Rateio frete (+) e desconto (−) proporcional ao valor do item
    const share = p.vProdCentavos / somaItens
    const ajuste = Math.round(
      share * parsed.vFreteCentavos - share * parsed.vDescCentavos,
    )
    const custoTotalItem = p.vProdCentavos + ajuste
    const fator = vinculo?.fatorConversao || MILESIMOS_POR_UNIDADE
    const qtdMilesimos = Math.round(p.qCom * fator)
    const custoUnitCentavos =
      p.qCom > 0 ? Math.round(custoTotalItem / p.qCom) : custoTotalItem

    const sugestoes = vinculo
      ? []
      : sugerirPorNome(p.xProd, p.cEAN)

    linhas.push({
      ...p,
      ajusteCentavos: ajuste,
      custoTotalCentavos: custoTotalItem,
      custoUnitCentavos,
      fatorConversao: fator,
      qtdMilesimos,
      itemId: vinculo?.itemId ?? sugestoes[0]?.id ?? null,
      itemNome: vinculo?.item?.nome ?? sugestoes[0]?.nome ?? null,
      vinculado: Boolean(vinculo),
      sugerido: !vinculo && sugestoes.length > 0,
      sugestoes,
    })
  }

  const pasta = pastaStorage || join(process.cwd(), 'storage', 'nfe')
  await mkdir(pasta, { recursive: true })
  const caminho = join(pasta, `${parsed.chave}.xml`)
  await writeFile(caminho, xmlBruto, 'utf8')

  const nota = existente
    ? await prisma.nfeEntrada.update({
        where: { id: existente.id },
        data: {
          fornecedorId: fornecedor?.id ?? null,
          caminhoXml: caminho,
          payloadJson: JSON.stringify({ parsed, linhas }),
          status: 'RASCUNHO',
        },
      })
    : await prisma.nfeEntrada.create({
        data: {
          chave: parsed.chave,
          fornecedorId: fornecedor?.id ?? null,
          caminhoXml: caminho,
          payloadJson: JSON.stringify({ parsed, linhas }),
          status: 'RASCUNHO',
        },
      })

  return { nota, fornecedor, linhas, parsed }
}

/**
 * Confirma conferência: salva vínculos novos + ENTRADA_NFE por item.
 * @param {number} nfeId
 * @param {Array<{ cProd: string, itemId: number, fatorConversao: number }>} vinculos
 */
export async function confirmarNfe(nfeId, vinculos = [], usuarioId = null) {
  const nota = await prisma.nfeEntrada.findUnique({ where: { id: Number(nfeId) } })
  if (!nota) throw erroHttp(404, 'NF-e não encontrada')
  if (nota.status === 'CONFIRMADA') throw erroHttp(409, 'Nota já importada')

  const payload = JSON.parse(nota.payloadJson || '{}')
  const linhas = payload.linhas || []

  return prisma.$transaction(async (tx) => {
    // * Atualiza/cria vínculos e aplica itemId nas linhas
    for (const v of vinculos) {
      if (!nota.fornecedorId || !v.itemId || !v.cProd) continue
      await tx.fornecedorItemVinculo.upsert({
        where: {
          fornecedorId_cprodFornecedor: {
            fornecedorId: nota.fornecedorId,
            cprodFornecedor: v.cProd,
          },
        },
        create: {
          fornecedorId: nota.fornecedorId,
          cprodFornecedor: v.cProd,
          itemId: Number(v.itemId),
          fatorConversao: Number(v.fatorConversao) || MILESIMOS_POR_UNIDADE,
          ean: v.ean || null,
        },
        update: {
          itemId: Number(v.itemId),
          fatorConversao: Number(v.fatorConversao) || MILESIMOS_POR_UNIDADE,
        },
      })
      const linha = linhas.find((l) => l.cProd === v.cProd)
      if (linha) {
        linha.itemId = Number(v.itemId)
        linha.fatorConversao =
          Number(v.fatorConversao) || MILESIMOS_POR_UNIDADE
        linha.qtdMilesimos = Math.round(
          (linha.qCom || 0) * linha.fatorConversao,
        )
      }
    }

    for (const linha of linhas) {
      if (!linha.itemId) {
        throw erroHttp(400, `Produto ${linha.cProd} sem vínculo de estoque`)
      }
      const micro = centavosParaMicroPorUnidade(linha.custoUnitCentavos)
      await registrarMovimento(tx, {
        itemId: linha.itemId,
        tipo: 'ENTRADA_NFE',
        quantidade: linha.qtdMilesimos,
        custoUnitMicro: micro,
        origemTipo: 'NFE',
        origemId: nota.id,
        usuarioId,
        motivo: `NF-e ${nota.chave}`,
      })
    }

    return tx.nfeEntrada.update({
      where: { id: nota.id },
      data: {
        status: 'CONFIRMADA',
        confirmadaEm: new Date(),
        payloadJson: JSON.stringify({ ...payload, linhas }),
      },
    })
  })
}

export function sha256(texto) {
  return createHash('sha256').update(texto).digest('hex')
}
