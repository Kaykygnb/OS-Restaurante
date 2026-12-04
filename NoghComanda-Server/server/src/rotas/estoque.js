/**
 * //@ts-check
 * Rotas HTTP do módulo de estoque.
 * * Conta admin (e-mail) tem acesso total; operador precisa de permissões.
 */

import { Router } from 'express'
import { prisma } from '../db.js'
import { exigirConta, exigirPermissao } from '../middlewares/auth.js'
import {
  listarItens,
  buscarItem,
  criarItem,
  atualizarItem,
  criarConversao,
  salvarFicha,
  listarFichas,
  abrirInventario,
  lancarContagem,
  listarAlertas,
  marcarAlertaLido,
  sugestaoCompras,
  resumoPainel,
} from '../servicos/estoque/crud.js'
import {
  statusEstoqueTamanho,
  sugerirItensParaVinculo,
  vincularRevendaAoTamanho,
  usosDoItemEstoque,
  statusEstoquePorProdutos,
} from '../servicos/estoque/vinculos.js'
import {
  entrada,
  registrarPerda,
  registrarConsumoInterno,
  produzir,
  fecharInventario,
  recalcularSaldos,
} from '../servicos/estoque/estoqueService.js'
import { importarXml, confirmarNfe } from '../servicos/estoque/nfeEntrada.js'
import {
  centavosParaMicroPorUnidade,
  custoTotalCentavos,
} from '../servicos/estoque/numeros.js'
import { ehConta, usuarioPode } from '../middlewares/auth.js'

const router = Router()

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

// * Leitura: conta ou estoque.ver
const podeVer = exigirPermissao('estoque.ver')
const podeEditar = exigirPermissao('estoque.editar')
/** Cozinha pode lançar perda (com teto); gerente usa estoque.editar. */
const podePerda = exigirPermissao('estoque.perda', 'estoque.editar')

/** Limite padrão de perda da cozinha sem aprovação (R$ 50,00). */
const LIMITE_PERDA_COZINHA_CENTAVOS = Number(
  process.env.ESTOQUE_LIMITE_PERDA_CENTAVOS || 5000,
)

router.get(
  '/painel',
  podeVer,
  asyncHandler(async (_req, res) => {
    res.json(await resumoPainel())
  }),
)

router.get(
  '/itens',
  podeVer,
  asyncHandler(async (req, res) => {
    res.json(await listarItens(req.query))
  }),
)

router.get(
  '/itens/:id',
  podeVer,
  asyncHandler(async (req, res) => {
    const item = await buscarItem(req.params.id)
    if (!item) return res.status(404).json({ erro: 'Item não encontrado' })
    res.json(item)
  }),
)

router.post(
  '/itens',
  podeEditar,
  asyncHandler(async (req, res) => {
    const usuarioId =
      req.auth?.papel === 'usuario' ? req.auth.id : null
    res.status(201).json(await criarItem(req.body || {}, usuarioId))
  }),
)

router.post(
  '/controlar-revenda',
  podeEditar,
  asyncHandler(async (req, res) => {
    // * Pipeline oficial: criar OU vincular + ficha 1:1
    const body = req.body || {}
    const result = await vincularRevendaAoTamanho({
      tamanhoId: body.tamanhoId,
      itemEstoqueId: body.itemEstoqueId,
      nome: body.nome,
      substituir: body.substituir === true,
      quantidadeUnidades: body.quantidadeUnidades,
    })
    res.status(result.jaExistia ? 200 : 201).json(result)
  }),
)

router.get(
  '/tamanhos/:tamanhoId/status',
  podeVer,
  asyncHandler(async (req, res) => {
    res.json(await statusEstoqueTamanho(req.params.tamanhoId))
  }),
)

router.get(
  '/sugestoes-vinculo',
  podeVer,
  asyncHandler(async (req, res) => {
    res.json(
      await sugerirItensParaVinculo(String(req.query.nome || ''), {
        limite: Number(req.query.limite) || 8,
      }),
    )
  }),
)

router.get(
  '/itens/:id/usos',
  podeVer,
  asyncHandler(async (req, res) => {
    const item = await buscarItem(req.params.id)
    if (!item) return res.status(404).json({ erro: 'Item não encontrado' })
    const usos = await usosDoItemEstoque(req.params.id)
    res.json({ item, usos })
  }),
)

router.post(
  '/status-produtos',
  podeVer,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.produtoIds) ? req.body.produtoIds : []
    res.json(await statusEstoquePorProdutos(ids))
  }),
)

router.patch(
  '/itens/:id',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.json(await atualizarItem(req.params.id, req.body || {}))
  }),
)

router.post(
  '/itens/:id/conversoes',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.status(201).json(await criarConversao(req.params.id, req.body || {}))
  }),
)

router.get(
  '/fichas',
  podeVer,
  asyncHandler(async (req, res) => {
    res.json(await listarFichas(req.query))
  }),
)

router.post(
  '/fichas',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.status(201).json(await salvarFicha(req.body || {}))
  }),
)

router.post(
  '/entradas',
  podeEditar,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const custoUnitMicro =
      body.custoUnitMicro != null
        ? Number(body.custoUnitMicro)
        : centavosParaMicroPorUnidade(body.custoUnitCentavos)
    const result = await prisma.$transaction((tx) =>
      entrada(tx, {
        itemId: Number(body.itemId),
        quantidadeUnidades: Number(body.quantidadeUnidades),
        fatorConversao: body.fatorConversao != null ? Number(body.fatorConversao) : undefined,
        custoUnitMicro,
        motivo: body.motivo,
        usuarioId: req.auth?.papel === 'usuario' ? req.auth.id : null,
        origemId: body.origemId,
      }),
    )
    res.status(201).json(result)
  }),
)

router.post(
  '/perdas',
  podePerda,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const itemId = Number(body.itemId)
    const qtd = Math.abs(Number(body.quantidadeMilesimos))
    const motivo = body.motivo
    const item = await prisma.itemEstoque.findUnique({ where: { id: itemId } })
    if (!item) return res.status(404).json({ erro: 'Item não encontrado' })

    const valorCentavos = custoTotalCentavos(qtd, item.custoMedioAtual)
    const ehGerente = ehConta(req) || usuarioPode(req, 'estoque.editar')
    const usuarioId =
      req.auth?.papel === 'usuario' ? req.auth.id : null

    // * Cozinha acima do limite → pendente (não mexe estoque ainda)
    if (!ehGerente && valorCentavos > LIMITE_PERDA_COZINHA_CENTAVOS) {
      const pendente = await prisma.estoquePerdaPendente.create({
        data: {
          itemId,
          quantidadeMilesimos: qtd,
          valorCentavos,
          motivo: String(motivo || '').trim(),
          solicitadoPorId: usuarioId,
          status: 'PENDENTE',
        },
      })
      return res.status(202).json({
        pendente: true,
        perda: pendente,
        mensagem: `Perda de ${(valorCentavos / 100).toFixed(2)} acima do limite — aguardando aprovação do gerente`,
      })
    }

    const result = await prisma.$transaction((tx) =>
      registrarPerda(tx, {
        itemId,
        quantidadeMilesimos: qtd,
        motivo,
        usuarioId,
      }),
    )
    res.status(201).json({ pendente: false, ...result, valorCentavos })
  }),
)

router.get(
  '/perdas-pendentes',
  podeEditar,
  asyncHandler(async (_req, res) => {
    res.json(
      await prisma.estoquePerdaPendente.findMany({
        where: { status: 'PENDENTE' },
        include: { item: true },
        orderBy: { criadoEm: 'desc' },
      }),
    )
  }),
)

router.post(
  '/perdas-pendentes/:id/aprovar',
  podeEditar,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id)
    const pend = await prisma.estoquePerdaPendente.findUnique({
      where: { id },
    })
    if (!pend || pend.status !== 'PENDENTE') {
      return res.status(404).json({ erro: 'Perda pendente não encontrada' })
    }
    const usuarioId =
      req.auth?.papel === 'usuario' ? req.auth.id : null
    await prisma.$transaction(async (tx) => {
      await registrarPerda(tx, {
        itemId: pend.itemId,
        quantidadeMilesimos: pend.quantidadeMilesimos,
        motivo: pend.motivo,
        usuarioId,
        origemId: pend.id,
      })
      await tx.estoquePerdaPendente.update({
        where: { id },
        data: {
          status: 'APROVADA',
          aprovadoPorId: usuarioId,
          resolvidoEm: new Date(),
        },
      })
    })
    res.json({ ok: true })
  }),
)

router.post(
  '/consumo-interno',
  podeEditar,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const result = await prisma.$transaction((tx) =>
      registrarConsumoInterno(tx, {
        itemId: Number(body.itemId),
        quantidadeMilesimos: Number(body.quantidadeMilesimos),
        motivo: body.motivo,
        usuarioId: req.auth?.papel === 'usuario' ? req.auth.id : null,
      }),
    )
    res.status(201).json(result)
  }),
)

router.post(
  '/producao',
  podeEditar,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const result = await prisma.$transaction((tx) =>
      produzir(tx, {
        preparoItemId: Number(body.preparoItemId),
        quantidadeMilesimos: Number(body.quantidadeMilesimos),
        fichaId: body.fichaId != null ? Number(body.fichaId) : undefined,
        usuarioId: req.auth?.papel === 'usuario' ? req.auth.id : null,
      }),
    )
    res.status(201).json(result)
  }),
)

router.post(
  '/inventarios',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.status(201).json(await abrirInventario(req.body || {}))
  }),
)

router.post(
  '/inventarios/:id/itens/:itemId',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.json(
      await lancarContagem(
        req.params.id,
        req.params.itemId,
        req.body?.saldoContado,
      ),
    )
  }),
)

router.post(
  '/inventarios/:id/fechar',
  podeEditar,
  asyncHandler(async (req, res) => {
    const result = await prisma.$transaction((tx) =>
      fecharInventario(tx, {
        inventarioId: Number(req.params.id),
        usuarioId: req.auth?.papel === 'usuario' ? req.auth.id : null,
      }),
    )
    res.json(result)
  }),
)

router.post(
  '/nfe/importar',
  podeEditar,
  asyncHandler(async (req, res) => {
    const xml = req.body?.xml
    if (!xml) return res.status(400).json({ erro: 'Envie { xml: "..." }' })
    res.status(201).json(await importarXml(xml))
  }),
)

router.post(
  '/nfe/:id/confirmar',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.json(
      await confirmarNfe(
        req.params.id,
        req.body?.vinculos || [],
        req.auth?.papel === 'usuario' ? req.auth.id : null,
      ),
    )
  }),
)

router.get(
  '/nfe/:id/xml',
  podeVer,
  asyncHandler(async (req, res) => {
    const nota = await prisma.nfeEntrada.findUnique({
      where: { id: Number(req.params.id) },
    })
    if (!nota?.caminhoXml) {
      return res.status(404).json({ erro: 'XML da nota não encontrado' })
    }
    res.download(nota.caminhoXml, `${nota.chave || 'nfe'}.xml`)
  }),
)

router.get(
  '/alertas',
  podeVer,
  asyncHandler(async (req, res) => {
    res.json(await listarAlertas(req.query.todos !== '1'))
  }),
)

router.post(
  '/alertas/:id/lido',
  podeEditar,
  asyncHandler(async (req, res) => {
    res.json(await marcarAlertaLido(req.params.id))
  }),
)

router.get(
  '/compras-sugeridas',
  podeVer,
  asyncHandler(async (_req, res) => {
    res.json(await sugestaoCompras())
  }),
)

router.post(
  '/recalcular',
  // * Só conta admin — operação pesada / manutenção
  exigirConta,
  asyncHandler(async (req, res) => {
    const itemId =
      req.body?.itemId != null ? Number(req.body.itemId) : undefined
    const result = await prisma.$transaction((tx) =>
      recalcularSaldos(tx, itemId),
    )
    res.json(result)
  }),
)

export default router
