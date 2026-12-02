/**
 * Cardápio (projeto-v1) — página de gestão de categorias, produtos e extras.
 *
 * ─── Categorias (persistidas na API Gerently) ────────────────────
 * Fonte da verdade: `../api/cardapio/categorias` → `/api/categorias`
 * Backend: `gerently_servidor/src/servicos/categorias.js`
 *
 * Mapeamento API → UI:
 *   CategoriaApi.status === true  →  Categoria.pausado === false
 *   CategoriaApi.status === false →  Categoria.pausado === true
 *   CategoriaApi.id (number)      →  Categoria.id (string)  — facilita keys React
 *
 * Pause vs Excluir:
 *   Pausar   → PUT { status: false }  (nome continua ocupado)
 *   Excluir  → DELETE                 (soft-delete + libera o nome no backend)
 *
 * Produtos: `../api/cardapio/produtos` → `/api/produtos`
 * Extras:   `../api/cardapio/grupos-extras` + `extras` → `/api/grupos-extras`, `/api/extras`
 */
import { useEffect, useRef, useState } from 'react'
import {
  atualizarCategoria,
  criarCategoria,
  listarCategorias,
  removerCategoria,
  type CategoriaApi,
} from '../api/cardapio/categorias'
import {
  atualizarProduto,
  atualizarTamanhoProduto,
  criarProduto,
  criarTamanhoProduto,
  listarProdutos,
  removerProduto,
  removerTamanhoProduto,
  type ProdutoApi,
  type TamanhoApi,
} from '../api/cardapio/produtos'
import {
  atualizarGrupoExtra,
  criarGrupoExtra,
  listarGruposExtras,
  removerGrupoExtra,
  type GrupoExtraApi,
} from '../api/cardapio/grupos-extras'
import {
  atualizarExtra,
  atualizarTamanhoExtra,
  criarExtra,
  criarTamanhoExtra,
  removerExtra,
  removerTamanhoExtra,
  type ExtraApi,
  type TamanhoExtraApi,
} from '../api/cardapio/extras'
import {
  FOTO_PRODUTO,
  urlFotoProduto,
} from '../api/cardapio/imagens'
import { API_BASE } from '../api/config'
import { ApiError } from '../api/http'
import PainelFotosProduto from './cardapio/PainelFotosProduto'
import './Cardapio.css'

// * ─────────────────────────────────────────────────────────────
// * TYPES — modelos locais do cardápio
// * ─────────────────────────────────────────────────────────────

type ItemTipo = 'item' | 'combo'
type ModoProduto = 'preparo' | 'pronto'
type Aba = 'produtos' | 'adicionais' | 'complementos'
type VistaItens = 'lista' | 'cards'

/** Tamanho/variante na UI. Sem foto — foto fica no produto/extra. */
type Tamanho = {
  id: string
  nome: string
  codigo: string
  codigoBarras: string | null
  custoMedioCentavos: number | null
  precoCentavos: number
  pausado: boolean
}

type Item = {
  id: string
  nome: string
  descricao: string
  tipo: ItemTipo
  modo: ModoProduto
  /** Caminho relativo da API (`/uploads/...`) para gravar de novo. */
  imageUrl?: string | null
  /** URL absoluta/resolvida para exibir na UI. */
  fotoUrl?: string | null
  pausado: boolean
  tamanhos: Tamanho[]
}

/**
 * Categoria na UI do Cardápio.
 * Espelha `CategoriaApi`, com `pausado` invertido de `status`.
 * `itens` vêm de `/api/produtos` agrupados por categoriaId.
 */
type Categoria = {
  /** Id da API convertido para string (ex.: "6"). */
  id: string
  nome: string
  /** Ordem de exibição; sync com a API no drag & drop. */
  ordem: number
  /** true quando a API está com status=false (pausada). */
  pausado: boolean
  itens: Item[]
}

type Adicional = {
  id: string
  nome: string
  descricao: string
  imageUrl?: string | null
  fotoUrl?: string | null
  pausado: boolean
  minEscolhas: number
  maxEscolhas: number
  tamanhos: Tamanho[]
}

type GrupoExtras = {
  id: string
  nome: string
  pausado: boolean
  minEscolhas: number
  maxEscolhas: number
  categoriaIds: string[]
  exclusoesProdutoIds: string[]
  itens: Adicional[]
}

type DragAlvo =
  | { tipo: 'categoria'; id: string }
  | { tipo: 'item'; categoriaId: string; id: string }

type TamanhoForm = {
  id: string
  nome: string
  codigo: string
  codigoBarras: string
  custoTexto: string
  precoTexto: string
}

type ModalProduto = {
  categoriaId: string
  tipo: ItemTipo
  modo: 'criar' | 'editar'
  itemId?: string
}

type TipoExtra = 'adicionais' | 'complementos'

type ModalGrupo = {
  tipo: TipoExtra
  modo: 'criar' | 'editar'
  grupoId?: string
}

type ModalExtra = {
  tipo: TipoExtra
  modo: 'criar' | 'editar'
  grupoId: string
  itemId?: string
}

type ModalConfirmacao = {
  titulo: string
  mensagem: string
  confirmarLabel?: string
  onConfirmar: () => void
}

// * ─────────────────────────────────────────────────────────────
// * HELPERS — conversão API ↔ UI, preço e tamanhos
// * ─────────────────────────────────────────────────────────────

/**
 * Converte o payload da API para o modelo da UI.
 * `itens` é opcional porque a API de categoria ainda não devolve produtos —
 * ao recarregar a lista, reaproveitamos os itens que já estavam no state.
 */
function categoriaDaApi(api: CategoriaApi, itens: Item[] = []): Categoria {
  return {
    id: String(api.id),
    nome: api.nome,
    ordem: api.ordem,
    pausado: !api.status,
    itens,
  }
}

/** Converte tamanho da API → UI (`status` → `pausado`). */
function tamanhoDaApi(api: TamanhoApi): Tamanho {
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

/** Converte produto da API → Item da UI. */
function produtoDaApi(api: ProdutoApi): Item {
  return {
    id: String(api.id),
    nome: api.nome,
    descricao: api.descricao ?? '',
    tipo: api.tipo === 'COMBO' ? 'combo' : 'item',
    modo: api.exigePreparo ? 'preparo' : 'pronto',
    imageUrl: api.imageUrl,
    fotoUrl: urlFotoProduto(api.imageUrl),
    pausado: !api.status,
    tamanhos: (api.tamanhos ?? []).map(tamanhoDaApi),
  }
}

/** Id numérico da API (tamanhos novos no form usam UUID local). */
function idTamanhoDaApi(id: string): number | null {
  if (!/^\d+$/.test(id)) return null
  const n = Number(id)
  return Number.isFinite(n) ? n : null
}

function tipoApiDoAba(aba: TipoExtra): 'ADICIONAL' | 'COMPLEMENTO' {
  return aba === 'complementos' ? 'COMPLEMENTO' : 'ADICIONAL'
}

function tamanhoExtraDaApi(api: TamanhoExtraApi): Tamanho {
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

function extraDaApi(api: ExtraApi): Adicional {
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

function grupoDaApi(api: GrupoExtraApi): GrupoExtras {
  return {
    id: String(api.id),
    nome: api.nome,
    pausado: !api.status,
    minEscolhas: api.minEscolhas,
    maxEscolhas: api.maxEscolhas,
    categoriaIds: (api.categoriaIds ?? []).map(String),
    exclusoesProdutoIds: (api.exclusoesProdutoIds ?? []).map(String),
    itens: (api.extras ?? []).map(extraDaApi),
  }
}

/** Extrai mensagem amigável de falhas da API (ou fallback genérico). */
function mensagemErroApi(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

function uid() {
  return crypto.randomUUID()
}

function formatarPreco(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function parsePreco(texto: string) {
  // * Aceita "10,50" / "10.50" / "1.234,56" → centavos (int)
  const limpo = texto.trim().replace(/[^\d,.-]/g, '')
  if (!limpo) return NaN
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.')
  return Math.round(Number(normalizado) * 100)
}

function centavosParaTexto(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function tamanhoFormVazio(
  nome = 'Único',
  precoTexto = '0,00',
  codigo = '',
  codigoBarras = '',
  custoTexto = '',
): TamanhoForm {
  return {
    id: uid(),
    nome,
    codigo,
    codigoBarras,
    custoTexto,
    precoTexto,
  }
}

function tamanhoParaForm(t: Tamanho): TamanhoForm {
  return {
    id: t.id,
    nome: t.nome === 'Único' ? '' : t.nome,
    codigo: t.codigo,
    codigoBarras: t.codigoBarras ?? '',
    custoTexto:
      t.custoMedioCentavos != null ? centavosParaTexto(t.custoMedioCentavos) : '',
    precoTexto: centavosParaTexto(t.precoCentavos),
  }
}

function parseEscolhas(texto: string): number | null {
  const n = Number(texto.trim())
  if (!Number.isSafeInteger(n) || n < 0) return null
  return n
}

function reordenar<T extends { id: string }>(lista: T[], origemId: string, destinoId: string) {
  if (origemId === destinoId) return lista
  const origem = lista.findIndex((item) => item.id === origemId)
  const destino = lista.findIndex((item) => item.id === destinoId)
  if (origem < 0 || destino < 0) return lista
  const copia = [...lista]
  const [movido] = copia.splice(origem, 1)
  copia.splice(destino, 0, movido)
  return copia
}

// * Chips de preço/tamanho — sem foto (foto só no produto)
function PrecosChips({
  tamanhos,
  onTogglePausa,
}: {
  tamanhos: Tamanho[]
  onTogglePausa: (tamanhoId: string) => void
}) {
  return (
    <div className="item-precos" title="Clique no tamanho para pausar/despausar">
      {tamanhos.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`item-preco-chip${tamanhos.length === 1 ? ' unico' : ''}${t.pausado ? ' pausado' : ''}`}
          aria-pressed={t.pausado}
          aria-label={
            t.pausado
              ? `Despausar tamanho ${t.nome}`
              : `Pausar tamanho ${t.nome}`
          }
          title={t.pausado ? 'Despausar tamanho' : 'Pausar tamanho'}
          onClick={() => onTogglePausa(t.id)}
        >
          {tamanhos.length === 1 ? null : <span>{t.nome}</span>}
          <strong>{formatarPreco(t.precoCentavos)}</strong>
          {t.codigo ? <code className="chip-codigo">{t.codigo}</code> : null}
          {t.pausado ? <em>Pausado</em> : null}
        </button>
      ))}
    </div>
  )
}

const VISTA_STORAGE_KEY = 'cardapio-vista-itens'

export default function Cardapio() {
  // * ─── State: navegação / layout ───
  const [aba, setAba] = useState<Aba>('produtos')
  const [vistaItens, setVistaItens] = useState<VistaItens>(() => {
    try {
      return localStorage.getItem(VISTA_STORAGE_KEY) === 'cards' ? 'cards' : 'lista'
    } catch {
      return 'lista'
    }
  })

  // * ─── State: categorias + produtos + grupos de extras (API) ───
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [carregandoCategorias, setCarregandoCategorias] = useState(true)
  /** Erro de listagem / pause / reorder (banner na área da lista). */
  const [erroListaCategorias, setErroListaCategorias] = useState('')
  const [gruposAdicionais, setGruposAdicionais] = useState<GrupoExtras[]>([])
  const [gruposComplementos, setGruposComplementos] = useState<GrupoExtras[]>(
    [],
  )
  const [carregandoExtras, setCarregandoExtras] = useState(true)
  const [erroListaExtras, setErroListaExtras] = useState('')
  const [grupoAberto, setGrupoAberto] = useState<string | null>(null)
  /** Accordion: qual categoria está expandida na aba Produtos. */
  const [categoriaAberta, setCategoriaAberta] = useState<string | null>(null)
  const [salvandoCategoria, setSalvandoCategoria] = useState(false)
  const [arrastando, setArrastando] = useState<DragAlvo | null>(null)
  const [menuItemAberto, setMenuItemAberto] = useState<string | null>(null)

  // * ─── State: modal criar/editar categoria ───
  const [modalCategoriaAberto, setModalCategoriaAberto] = useState(false)
  /**
   * null  → modal em modo criar
   * string → id da categoria sendo editada (rename)
   */
  const [categoriaEditandoId, setCategoriaEditandoId] = useState<string | null>(
    null,
  )
  const [nomeCategoriaNova, setNomeCategoriaNova] = useState('')
  /** Erro exibido dentro do modal (duplicata, validação, falha de rede). */
  const [erroCategoria, setErroCategoria] = useState('')

  // * ─── State: modal produto (item/combo) ───
  const [modalProduto, setModalProduto] = useState<ModalProduto | null>(null)
  const [formNomeProduto, setFormNomeProduto] = useState('')
  const [formDescricaoProduto, setFormDescricaoProduto] = useState('')
  const [formModoProduto, setFormModoProduto] = useState<ModoProduto>('preparo')
  const [formTamanhos, setFormTamanhos] = useState<TamanhoForm[]>([
    tamanhoFormVazio(),
  ])
  /** Preview absoluto para `<img>` (via `urlFotoProduto`). */
  const [formFotoUrl, setFormFotoUrl] = useState<string | null>(null)
  /** Caminho relativo `/uploads/...` gravado em `produto.imageUrl`. */
  const [formFotoImageUrl, setFormFotoImageUrl] = useState<string | null>(null)
  /**
   * Painel de galeria compartilhado (produto ou extra).
   * `null` = fechado; senão indica qual form recebe a escolha.
   */
  const [painelFotosPara, setPainelFotosPara] = useState<
    'produto' | 'extra' | null
  >(null)
  const [erroProduto, setErroProduto] = useState('')
  const [salvandoProduto, setSalvandoProduto] = useState(false)
  const [confirmarGratis, setConfirmarGratis] = useState(false)

  // * ─── State: modal grupo de extras ───
  const [modalGrupo, setModalGrupo] = useState<ModalGrupo | null>(null)
  const [formGrupoNome, setFormGrupoNome] = useState('')
  const [formGrupoMin, setFormGrupoMin] = useState('0')
  const [formGrupoMax, setFormGrupoMax] = useState('1')
  const [formGrupoCategorias, setFormGrupoCategorias] = useState<string[]>([])
  const [formGrupoExclusoes, setFormGrupoExclusoes] = useState<string[]>([])
  const [erroGrupo, setErroGrupo] = useState('')
  const [salvandoGrupo, setSalvandoGrupo] = useState(false)

  // * ─── State: modal item de adicional/complemento ───
  const [modalExtra, setModalExtra] = useState<ModalExtra | null>(null)
  const [formExtraNome, setFormExtraNome] = useState('')
  const [formExtraDescricao, setFormExtraDescricao] = useState('')
  const [formExtraMin, setFormExtraMin] = useState('0')
  const [formExtraMax, setFormExtraMax] = useState('1')
  const [formExtraFotoUrl, setFormExtraFotoUrl] = useState<string | null>(null)
  const [formExtraFotoImageUrl, setFormExtraFotoImageUrl] = useState<
    string | null
  >(null)
  const [formExtraTamanhos, setFormExtraTamanhos] = useState<TamanhoForm[]>([
    tamanhoFormVazio(),
  ])
  const [erroExtra, setErroExtra] = useState('')
  const [confirmarGratisExtra, setConfirmarGratisExtra] = useState(false)
  const [salvandoExtra, setSalvandoExtra] = useState(false)

  // * ─── State: confirmação genérica (excluir etc.) ───
  const [modalConfirmacao, setModalConfirmacao] =
    useState<ModalConfirmacao | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const inputCategoriaRef = useRef<HTMLInputElement | null>(null)
  const inputProdutoRef = useRef<HTMLInputElement | null>(null)
  const inputGrupoRef = useRef<HTMLInputElement | null>(null)
  const inputExtraRef = useRef<HTMLInputElement | null>(null)

  // * ─────────────────────────────────────────────────────────────
  // * EFFECTS
  // * ─────────────────────────────────────────────────────────────

  useEffect(() => {
    try {
      localStorage.setItem(VISTA_STORAGE_KEY, vistaItens)
    } catch {
      // // Private mode / storage bloqueado — ignora
    }
  }, [vistaItens])

  // * ─────────────────────────────────────────────────────────────
  // * CATEGORIAS (API Gerently)
  // * Fluxo: carregar → criar/editar → pausar → excluir → reordenar
  // * ─────────────────────────────────────────────────────────────

  /**
   * Busca categorias + produtos na API e monta a árvore da UI.
   * `manterItens` ficou só por compatibilidade de assinatura — produtos
   * sempre vêm frescos de `/api/produtos?todas=1`.
   */
  async function carregarCategorias(_manterItens = true) {
    setCarregandoCategorias(true)
    setErroListaCategorias('')
    try {
      const [lista, produtos] = await Promise.all([
        listarCategorias(true),
        listarProdutos({ todas: true }),
      ])

      const itensPorCategoria = new Map<string, Item[]>()
      for (const p of produtos) {
        const catId = String(p.categoriaId)
        const listaItens = itensPorCategoria.get(catId) ?? []
        listaItens.push(produtoDaApi(p))
        itensPorCategoria.set(catId, listaItens)
      }

      setCategorias(
        lista.map((c) =>
          categoriaDaApi(c, itensPorCategoria.get(String(c.id)) ?? []),
        ),
      )
      setCategoriaAberta((aberta) => {
        if (aberta && lista.some((c) => String(c.id) === aberta)) return aberta
        return lista[0] ? String(lista[0].id) : null
      })
    } catch (err) {
      setErroListaCategorias(
        mensagemErroApi(err, 'Não foi possível carregar o cardápio.'),
      )
    } finally {
      setCarregandoCategorias(false)
    }
  }

  useEffect(() => {
    void carregarCategorias()
  }, [])

  /**
   * Busca grupos ADICIONAL + COMPLEMENTO (com itens e tamanhos).
   * `todas=1` traz pausados também.
   */
  async function carregarGruposExtras() {
    setCarregandoExtras(true)
    setErroListaExtras('')
    try {
      const [adicionais, complementos] = await Promise.all([
        listarGruposExtras({ tipo: 'ADICIONAL', todas: true }),
        listarGruposExtras({ tipo: 'COMPLEMENTO', todas: true }),
      ])
      const gruposAdic = adicionais.map(grupoDaApi)
      const gruposComp = complementos.map(grupoDaApi)
      setGruposAdicionais(gruposAdic)
      setGruposComplementos(gruposComp)
      setGrupoAberto((aberto) => {
        if (aberto) {
          const aindaExiste = [...gruposAdic, ...gruposComp].some(
            (g) => g.id === aberto,
          )
          if (aindaExiste) return aberto
        }
        return gruposAdic[0]?.id ?? gruposComp[0]?.id ?? null
      })
    } catch (err) {
      setErroListaExtras(
        mensagemErroApi(err, 'Não foi possível carregar os extras.'),
      )
    } finally {
      setCarregandoExtras(false)
    }
  }

  useEffect(() => {
    void carregarGruposExtras()
  }, [])

  // * Fecha o menu ⋮ ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!menuItemAberto) return

    function fecharPorFora(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuItemAberto(null)
      }
    }

    function fecharPorEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuItemAberto(null)
    }

    document.addEventListener('mousedown', fecharPorFora)
    document.addEventListener('keydown', fecharPorEsc)
    return () => {
      document.removeEventListener('mousedown', fecharPorFora)
      document.removeEventListener('keydown', fecharPorEsc)
    }
  }, [menuItemAberto])

  // * Foco no 1º input + Esc fecha o modal mais alto (painel fotos / confirmação primeiro)
  useEffect(() => {
    if (
      !modalCategoriaAberto &&
      !modalProduto &&
      !modalGrupo &&
      !modalExtra &&
      !modalConfirmacao &&
      !painelFotosPara
    ) {
      return
    }

    if (modalConfirmacao || painelFotosPara) {
      // overlays por cima — não rouba foco do formulário de baixo
    } else if (modalExtra) inputExtraRef.current?.focus()
    else if (modalGrupo) inputGrupoRef.current?.focus()
    else if (modalCategoriaAberto) inputCategoriaRef.current?.focus()
    else if (modalProduto) inputProdutoRef.current?.focus()

    function fecharPorEsc(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (modalConfirmacao) setModalConfirmacao(null)
      else if (painelFotosPara) setPainelFotosPara(null)
      else if (modalExtra) fecharModalExtra()
      else if (modalGrupo) fecharModalGrupo()
      else if (modalProduto) fecharModalProduto()
      else if (modalCategoriaAberto) fecharModalCategoria()
    }

    document.addEventListener('keydown', fecharPorEsc)
    return () => document.removeEventListener('keydown', fecharPorEsc)
  }, [
    modalCategoriaAberto,
    modalProduto,
    modalGrupo,
    modalExtra,
    modalConfirmacao,
    painelFotosPara,
  ])

  function nomeCategoria(id: string) {
    return categorias.find((c) => c.id === id)?.nome ?? id
  }

  function buscarNomeProduto(id: string) {
    for (const cat of categorias) {
      const item = cat.itens.find((i) => i.id === id)
      if (item) return item.nome
    }
    return id
  }

  // * ─── CRUD categoria (modal + validações de nome) ───

  /** Abre o modal em modo criar. */
  function abrirModalCategoria() {
    setCategoriaEditandoId(null)
    setNomeCategoriaNova('')
    setErroCategoria('')
    setModalCategoriaAberto(true)
  }

  /** Abre o modal em modo editar (rename), pré-preenchendo o nome. */
  function abrirModalCategoriaEditar(categoria: Categoria) {
    setCategoriaEditandoId(categoria.id)
    setNomeCategoriaNova(categoria.nome)
    setErroCategoria('')
    setMenuItemAberto(null)
    setModalCategoriaAberto(true)
  }

  /** Fecha o modal e limpa campos/erros (não descarta a lista). */
  function fecharModalCategoria() {
    setModalCategoriaAberto(false)
    setCategoriaEditandoId(null)
    setNomeCategoriaNova('')
    setErroCategoria('')
  }

  /** Mesma normalização do backend (trim + lower case pt-BR). */
  function normalizarNomeCategoria(nome: string) {
    return nome.trim().toLocaleLowerCase('pt-BR')
  }

  /**
   * Texto de conflito de nome para o usuário.
   * Pausada e ativa bloqueiam igual — a diferença é a orientação (despause vs altere).
   */
  function mensagemNomeCategoriaDuplicado(existente: Categoria) {
    if (existente.pausado) {
      return `Altere o nome ou despause a categoria "${existente.nome}". Não criamos outra com o mesmo nome — isso evita confusão no lançamento, adicionais e relatórios.`
    }
    return `Altere o nome. A categoria "${existente.nome}" já existe. Não permitimos nomes iguais para evitar confusão na operação (lançamento, adicionais e relatórios).`
  }

  /**
   * Procura outra categoria com o mesmo nome (case-insensitive).
   * Ignora a própria categoria quando estamos editando (`categoriaEditandoId`).
   */
  function buscarCategoriaComMesmoNome(
    nomeDigitado: string,
    lista: Categoria[] = categorias,
  ) {
    const nome = normalizarNomeCategoria(nomeDigitado)
    if (nome.length < 2) return null
    return (
      lista.find(
        (c) =>
          normalizarNomeCategoria(c.nome) === nome &&
          c.id !== categoriaEditandoId,
      ) ?? null
    )
  }

  /**
   * Submit do modal de categoria (criar ou editar).
   *
   * Passos:
   * 1. Valida tamanho do nome
   * 2. Relê a API só para checar conflito (sem setCategorias — evita “aparecer pausada”)
   * 3. PUT (editar) ou POST (criar)
   * 4. Atualiza o state local e fecha o modal
   *
   * O backend também valida unicidade (409); o check local dá feedback imediato.
   */
  async function salvarCategoria(e: React.FormEvent) {
    e.preventDefault()
    const nome = nomeCategoriaNova.trim()
    if (nome.length < 2) {
      setErroCategoria('Informe um nome com pelo menos 2 caracteres.')
      return
    }

    setSalvandoCategoria(true)
    setErroCategoria('')
    try {
      // ! Só consulta conflito — NÃO faça setCategorias aqui
      // ! (senão uma pausada antiga “aparece” e parece que criou pausada)
      const listaApi = await listarCategorias(true)
      const listaLocal = listaApi.map((c) => categoriaDaApi(c, []))
      const conflito = buscarCategoriaComMesmoNome(nome, listaLocal)
      if (conflito) {
        setErroCategoria(mensagemNomeCategoriaDuplicado(conflito))
        return
      }

      if (categoriaEditandoId) {
        const atualizada = await atualizarCategoria(categoriaEditandoId, {
          nome,
        })
        setCategorias((atual) =>
          atual
            .map((c) =>
              c.id === categoriaEditandoId
                ? categoriaDaApi(atualizada, c.itens)
                : c,
            )
            .sort((a, b) => a.ordem - b.ordem),
        )
      } else {
        const criada = await criarCategoria({ nome })
        // ! Create nunca deve voltar pausada — se vier, algo quebrou no backend
        if (!criada.status) {
          setErroCategoria(
            'A categoria foi salva pausada no servidor. Recarregue a lista e tente despausar.',
          )
          return
        }
        const nova = categoriaDaApi(criada, [])
        setCategorias((atual) =>
          [...atual.filter((c) => c.id !== nova.id), nova].sort(
            (a, b) => a.ordem - b.ordem,
          ),
        )
        setCategoriaAberta(nova.id)
        setAba('produtos')
      }
      fecharModalCategoria()
    } catch (err) {
      setErroCategoria(
        mensagemErroApi(
          err,
          categoriaEditandoId
            ? 'Não foi possível salvar a categoria.'
            : 'Não foi possível criar a categoria.',
        ),
      )
    } finally {
      setSalvandoCategoria(false)
    }
  }

  // * ─────────────────────────────────────────────────────────────
  // * PRODUTOS (itens/combos) — API Gerently + fotos via /uploads
  // * ─────────────────────────────────────────────────────────────

  function limparFotoForm() {
    setFormFotoUrl(null)
    setFormFotoImageUrl(null)
  }

  function limparFotoExtraForm() {
    setFormExtraFotoUrl(null)
    setFormExtraFotoImageUrl(null)
  }

  function escolherFotoDoPainel(imageUrl: string) {
    if (painelFotosPara === 'extra') {
      setFormExtraFotoImageUrl(imageUrl)
      setFormExtraFotoUrl(urlFotoProduto(imageUrl))
      if (erroExtra) setErroExtra('')
    } else {
      setFormFotoImageUrl(imageUrl)
      setFormFotoUrl(urlFotoProduto(imageUrl))
      if (erroProduto) setErroProduto('')
    }
    setPainelFotosPara(null)
  }

  function abrirModalProduto(tipo: ItemTipo, categoriaId: string) {
    setModalProduto({ tipo, categoriaId, modo: 'criar' })
    setFormNomeProduto('')
    setFormDescricaoProduto('')
    setFormModoProduto('preparo')
    setFormTamanhos([tamanhoFormVazio()])
    limparFotoForm()
    setPainelFotosPara(null)
    setErroProduto('')
    setConfirmarGratis(false)
    setMenuItemAberto(null)
    setCategoriaAberta(categoriaId)
  }

  function abrirModalProdutoEditar(categoriaId: string, item: Item) {
    setModalProduto({
      tipo: item.tipo,
      categoriaId,
      modo: 'editar',
      itemId: item.id,
    })
    setFormNomeProduto(item.nome)
    setFormDescricaoProduto(item.descricao)
    setFormModoProduto(item.modo)
    setFormTamanhos(
      item.tamanhos.length > 0
        ? item.tamanhos.map(tamanhoParaForm)
        : [tamanhoFormVazio()],
    )
    setFormFotoImageUrl(item.imageUrl ?? null)
    setFormFotoUrl(item.fotoUrl ?? null)
    setPainelFotosPara(null)
    setErroProduto('')
    setConfirmarGratis(false)
    setMenuItemAberto(null)
    setCategoriaAberta(categoriaId)
  }

  function fecharModalProduto() {
    setModalProduto(null)
    setPainelFotosPara(null)
    limparFotoForm()
    setErroProduto('')
    setConfirmarGratis(false)
  }

  function atualizarTamanhoForm(
    id: string,
    campo: Exclude<keyof TamanhoForm, 'id'>,
    valor: string,
  ) {
    setFormTamanhos((atual) =>
      atual.map((t) => (t.id === id ? { ...t, [campo]: valor } : t)),
    )
    if (confirmarGratis) setConfirmarGratis(false)
  }

  function adicionarTamanhoForm() {
    setFormTamanhos((atual) => [...atual, tamanhoFormVazio('', '0,00')])
    setConfirmarGratis(false)
  }

  function removerTamanhoForm(id: string) {
    setFormTamanhos((atual) =>
      atual.length <= 1 ? atual : atual.filter((t) => t.id !== id),
    )
    setConfirmarGratis(false)
  }

  function removerFotoProduto() {
    limparFotoForm()
  }

  function removerFotoExtra() {
    limparFotoExtraForm()
  }

  function montarTamanhosDoForm(): Tamanho[] | null {
    const custosInvalidos = formTamanhos.some((t) => {
      const texto = t.custoTexto.trim()
      if (!texto) return false
      const custo = parsePreco(texto)
      return !Number.isFinite(custo) || custo < 0
    })
    if (custosInvalidos) {
      setErroProduto('Informe um custo médio válido ou deixe em branco.')
      return null
    }

    const tamanhos: Tamanho[] = formTamanhos.map((t) => {
      const custoTexto = t.custoTexto.trim()
      const custoBruto = custoTexto ? parsePreco(custoTexto) : null
      return {
        id: t.id,
        nome:
          t.nome.trim() ||
          (formTamanhos.length === 1 ? 'Único' : ''),
        // Vazio → backend gera o código PDV automaticamente
        codigo: t.codigo.trim().toUpperCase(),
        codigoBarras: t.codigoBarras.trim() || null,
        custoMedioCentavos:
          custoBruto !== null && Number.isFinite(custoBruto) ? custoBruto : null,
        precoCentavos: parsePreco(t.precoTexto),
        pausado: false,
      }
    })

    if (tamanhos.some((t) => !t.nome)) {
      setErroProduto('Todos os tamanhos precisam de um nome.')
      return null
    }

    if (
      tamanhos.some(
        (t) => !Number.isFinite(t.precoCentavos) || t.precoCentavos < 0,
      )
    ) {
      setErroProduto('Informe um preço válido para cada tamanho.')
      return null
    }

    const nomes = new Set(tamanhos.map((t) => t.nome.toLowerCase()))
    if (nomes.size !== tamanhos.length) {
      setErroProduto('Não pode haver tamanhos com o mesmo nome.')
      return null
    }

    const codigosInformados = tamanhos
      .map((t) => t.codigo.toLowerCase())
      .filter(Boolean)
    if (new Set(codigosInformados).size !== codigosInformados.length) {
      setErroProduto('Não pode haver tamanhos com o mesmo código.')
      return null
    }

    const barras = tamanhos
      .map((t) => t.codigoBarras?.toLowerCase())
      .filter((c): c is string => Boolean(c))
    if (new Set(barras).size !== barras.length) {
      setErroProduto('Não pode haver tamanhos com o mesmo código de barras.')
      return null
    }

    return tamanhos
  }

  /** POST /api/produtos e injeta o item na categoria aberta. */
  async function criarProdutoComTamanhos(tamanhos: Tamanho[]) {
    if (!modalProduto) return

    setSalvandoProduto(true)
    setErroProduto('')
    try {
      const criado = await criarProduto({
        nome: formNomeProduto.trim(),
        descricao: formDescricaoProduto.trim() || null,
        imageUrl: formFotoImageUrl,
        tipo: modalProduto.tipo === 'combo' ? 'COMBO' : 'ITEM',
        exigePreparo: formModoProduto === 'preparo',
        categoriaId: modalProduto.categoriaId,
        tamanhos: tamanhos.map((t) => ({
          nome: t.nome,
          precoCentavos: t.precoCentavos,
          ...(t.codigo ? { codigo: t.codigo } : {}),
          codigoBarras: t.codigoBarras,
          custoMedioCentavos: t.custoMedioCentavos,
        })),
      })

      const novo = produtoDaApi(criado)
      setCategorias((atual) =>
        atual.map((cat) =>
          cat.id === modalProduto.categoriaId
            ? { ...cat, itens: [...cat.itens, novo] }
            : cat,
        ),
      )
      setCategoriaAberta(modalProduto.categoriaId)
      fecharModalProduto()
    } catch (err) {
      setErroProduto(
        mensagemErroApi(err, 'Não foi possível criar o produto.'),
      )
    } finally {
      setSalvandoProduto(false)
    }
  }

  /**
   * PUT produto + sync de tamanhos (atualiza existentes, cria novos, remove os que saíram).
   */
  async function salvarProdutoEditado(tamanhos: Tamanho[]) {
    if (!modalProduto?.itemId) return
    const itemId = modalProduto.itemId
    const categoriaId = modalProduto.categoriaId
    const itemAtual = categorias
      .find((c) => c.id === categoriaId)
      ?.itens.find((i) => i.id === itemId)
    if (!itemAtual) {
      setErroProduto('Produto não encontrado na lista.')
      return
    }

    setSalvandoProduto(true)
    setErroProduto('')
    try {
      await atualizarProduto(itemId, {
        nome: formNomeProduto.trim(),
        descricao: formDescricaoProduto.trim() || null,
        imageUrl: formFotoImageUrl,
        tipo: modalProduto.tipo === 'combo' ? 'COMBO' : 'ITEM',
        exigePreparo: formModoProduto === 'preparo',
      })

      const idsNoForm = new Set(
        tamanhos
          .map((t) => idTamanhoDaApi(t.id))
          .filter((id): id is number => id != null)
          .map(String),
      )

      for (const antigo of itemAtual.tamanhos) {
        if (!idsNoForm.has(antigo.id)) {
          await removerTamanhoProduto(itemId, antigo.id)
        }
      }

      for (const t of tamanhos) {
        const apiId = idTamanhoDaApi(t.id)
        if (apiId != null) {
          await atualizarTamanhoProduto(itemId, apiId, {
            nome: t.nome,
            precoCentavos: t.precoCentavos,
            codigoBarras: t.codigoBarras,
            custoMedioCentavos: t.custoMedioCentavos,
          })
        } else {
          await criarTamanhoProduto(itemId, {
            nome: t.nome,
            precoCentavos: t.precoCentavos,
            ...(t.codigo ? { codigo: t.codigo } : {}),
            codigoBarras: t.codigoBarras,
            custoMedioCentavos: t.custoMedioCentavos,
          })
        }
      }

      // Relê a lista para refletir códigos gerados / tamanhos novos
      await carregarCategorias()
      setCategoriaAberta(categoriaId)
      fecharModalProduto()
    } catch (err) {
      setErroProduto(
        mensagemErroApi(err, 'Não foi possível salvar o produto.'),
      )
    } finally {
      setSalvandoProduto(false)
    }
  }

  function salvarProduto(e: React.FormEvent) {
    e.preventDefault()
    if (!modalProduto || salvandoProduto) return

    const nome = formNomeProduto.trim()
    if (nome.length < 2) {
      setErroProduto('Informe um nome com pelo menos 2 caracteres.')
      setConfirmarGratis(false)
      return
    }

    const tamanhos = montarTamanhosDoForm()
    if (!tamanhos) {
      setConfirmarGratis(false)
      return
    }

    if (tamanhos.some((t) => t.precoCentavos === 0) && !confirmarGratis) {
      setErroProduto('')
      setConfirmarGratis(true)
      return
    }

    if (modalProduto.modo === 'editar') {
      void salvarProdutoEditado(tamanhos)
    } else {
      void criarProdutoComTamanhos(tamanhos)
    }
  }

  /**
   * Alterna pausa da categoria (PUT status).
   * Pause ≠ exclusão: o nome continua ocupado; para liberar o nome use excluir.
   * `proximoStatus` = o inverso de `pausado` atual (pausado=true → status true = despausar).
   */
  async function alternarPausaCategoria(id: string) {
    const cat = categorias.find((c) => c.id === id)
    if (!cat) return
    const proximoStatus = cat.pausado
    try {
      const atualizada = await atualizarCategoria(id, { status: proximoStatus })
      setCategorias((atual) =>
        atual.map((c) =>
          c.id === id ? categoriaDaApi(atualizada, c.itens) : c,
        ),
      )
    } catch (err) {
      setErroListaCategorias(
        mensagemErroApi(err, 'Não foi possível atualizar a categoria.'),
      )
    }
  }

  async function alternarPausaItem(categoriaId: string, itemId: string) {
    const cat = categorias.find((c) => c.id === categoriaId)
    const item = cat?.itens.find((i) => i.id === itemId)
    if (!item) return
    try {
      const atualizado = await atualizarProduto(itemId, {
        status: item.pausado,
      })
      const mapeado = produtoDaApi(atualizado)
      setCategorias((atual) =>
        atual.map((c) =>
          c.id === categoriaId
            ? {
                ...c,
                itens: c.itens.map((i) => (i.id === itemId ? mapeado : i)),
              }
            : c,
        ),
      )
    } catch (err) {
      setErroListaCategorias(
        mensagemErroApi(err, 'Não foi possível atualizar o produto.'),
      )
    }
  }

  function alternarPausaTamanhoItem(
    categoriaId: string,
    itemId: string,
    tamanhoId: string,
  ) {
    setCategorias((atual) =>
      atual.map((cat) =>
        cat.id === categoriaId
          ? {
              ...cat,
              itens: cat.itens.map((item) =>
                item.id === itemId
                  ? {
                      ...item,
                      tamanhos: item.tamanhos.map((t) =>
                        t.id === tamanhoId ? { ...t, pausado: !t.pausado } : t,
                      ),
                    }
                  : item,
              ),
            }
          : cat,
      ),
    )
  }

  const abaExtras: 'adicionais' | 'complementos' | null =
    aba === 'adicionais' || aba === 'complementos' ? aba : null
  const rotuloExtra = abaExtras === 'complementos' ? 'complemento' : 'adicional'
  const rotuloExtras =
    abaExtras === 'complementos' ? 'complementos' : 'adicionais'
  const gruposExtras =
    abaExtras === 'complementos' ? gruposComplementos : gruposAdicionais

  function atualizarGruposExtras(
    updater: (atual: GrupoExtras[]) => GrupoExtras[],
  ) {
    if (abaExtras === 'complementos') setGruposComplementos(updater)
    else setGruposAdicionais(updater)
  }

  /**
   * Pede confirmação e exclui a categoria (soft-delete na API).
   * Depois some da lista local; o nome fica livre para recriar.
   */
  function excluirCategoria(id: string) {
    const cat = categorias.find((c) => c.id === id)
    if (!cat) return
    setModalConfirmacao({
      titulo: 'Excluir categoria',
      mensagem: `Excluir a categoria "${cat.nome}"${cat.itens.length ? ` e seus ${cat.itens.length} itens` : ''}? O nome fica livre para criar outra categoria depois.`,
      confirmarLabel: 'Excluir',
      onConfirmar: () => {
        void (async () => {
          try {
            // Soft-delete no backend: status=false + renomeia para `Nome.__del.{id}`
            await removerCategoria(id)
            setCategorias((atual) => atual.filter((c) => c.id !== id))
            setCategoriaAberta((aberta) => (aberta === id ? null : aberta))
            setModalConfirmacao(null)
          } catch (err) {
            setModalConfirmacao(null)
            setErroListaCategorias(
              mensagemErroApi(err, 'Não foi possível excluir a categoria.'),
            )
          }
        })()
      },
    })
  }

  function excluirItem(categoriaId: string, itemId: string) {
    const cat = categorias.find((c) => c.id === categoriaId)
    const item = cat?.itens.find((i) => i.id === itemId)
    if (!item) return
    setModalConfirmacao({
      titulo: 'Excluir item',
      mensagem: `Excluir "${item.nome}"?`,
      confirmarLabel: 'Excluir',
      onConfirmar: () => {
        void (async () => {
          try {
            await removerProduto(itemId)
            setCategorias((atual) =>
              atual.map((c) =>
                c.id === categoriaId
                  ? { ...c, itens: c.itens.filter((i) => i.id !== itemId) }
                  : c,
              ),
            )
            setModalConfirmacao(null)
          } catch (err) {
            setModalConfirmacao(null)
            setErroListaCategorias(
              mensagemErroApi(err, 'Não foi possível excluir o produto.'),
            )
          }
        })()
      },
    })
  }

  // * ─────────────────────────────────────────────────────────────
  // * EXTRAS — grupos + itens (adicionais / complementos) via API
  // * ─────────────────────────────────────────────────────────────

  function abrirModalGrupoCriar() {
    if (!abaExtras) return
    setModalGrupo({ tipo: abaExtras, modo: 'criar' })
    setFormGrupoNome('')
    setFormGrupoMin('0')
    setFormGrupoMax('1')
    setFormGrupoCategorias(categorias[0] ? [categorias[0].id] : [])
    setFormGrupoExclusoes([])
    setErroGrupo('')
  }

  function abrirModalGrupoEditar(grupo: GrupoExtras) {
    if (!abaExtras) return
    setModalGrupo({ tipo: abaExtras, modo: 'editar', grupoId: grupo.id })
    setFormGrupoNome(grupo.nome)
    setFormGrupoMin(String(grupo.minEscolhas))
    setFormGrupoMax(String(grupo.maxEscolhas))
    setFormGrupoCategorias([...grupo.categoriaIds])
    setFormGrupoExclusoes([...grupo.exclusoesProdutoIds])
    setErroGrupo('')
    setMenuItemAberto(null)
  }

  function fecharModalGrupo() {
    if (salvandoGrupo) return
    setModalGrupo(null)
    setErroGrupo('')
  }

  function salvarGrupo(e: React.FormEvent) {
    e.preventDefault()
    if (!modalGrupo || salvandoGrupo) return
    const nome = formGrupoNome.trim()
    if (nome.length < 2) {
      setErroGrupo('Informe um nome com pelo menos 2 caracteres.')
      return
    }
    if (formGrupoCategorias.length === 0) {
      setErroGrupo('Selecione ao menos 1 categoria vinculada.')
      return
    }
    const minEscolhas = parseEscolhas(formGrupoMin)
    const maxEscolhas = parseEscolhas(formGrupoMax)
    if (minEscolhas == null) {
      setErroGrupo('Mín. de escolhas inválido (inteiro ≥ 0).')
      return
    }
    if (maxEscolhas == null || maxEscolhas < 1) {
      setErroGrupo('Máx. de escolhas inválido (inteiro ≥ 1).')
      return
    }
    if (minEscolhas > maxEscolhas) {
      setErroGrupo('Mínimo não pode ser maior que o máximo.')
      return
    }

    void (async () => {
      setSalvandoGrupo(true)
      setErroGrupo('')
      try {
        if (modalGrupo.modo === 'criar') {
          const criado = await criarGrupoExtra({
            nome,
            tipo: tipoApiDoAba(modalGrupo.tipo),
            categoriaIds: formGrupoCategorias,
            exclusoesProdutoIds: formGrupoExclusoes,
            minEscolhas,
            maxEscolhas,
          })
          const novo = grupoDaApi(criado)
          if (modalGrupo.tipo === 'complementos') {
            setGruposComplementos((atual) => [...atual, novo])
          } else {
            setGruposAdicionais((atual) => [...atual, novo])
          }
          setGrupoAberto(novo.id)
        } else if (modalGrupo.grupoId) {
          const atualizado = await atualizarGrupoExtra(modalGrupo.grupoId, {
            nome,
            categoriaIds: formGrupoCategorias,
            exclusoesProdutoIds: formGrupoExclusoes,
            minEscolhas,
            maxEscolhas,
          })
          const grupoUi = grupoDaApi(atualizado)
          const setter =
            modalGrupo.tipo === 'complementos'
              ? setGruposComplementos
              : setGruposAdicionais
          setter((atual) =>
            atual.map((g) => (g.id === grupoUi.id ? grupoUi : g)),
          )
        }
        setModalGrupo(null)
      } catch (err) {
        setErroGrupo(mensagemErroApi(err, 'Não foi possível salvar o grupo.'))
      } finally {
        setSalvandoGrupo(false)
      }
    })()
  }

  function abrirModalExtraCriar(grupoId: string) {
    if (!abaExtras) return
    setModalExtra({ tipo: abaExtras, modo: 'criar', grupoId })
    setFormExtraNome('')
    setFormExtraDescricao('')
    setFormExtraMin('0')
    setFormExtraMax('1')
    limparFotoExtraForm()
    setFormExtraTamanhos([tamanhoFormVazio()])
    setPainelFotosPara(null)
    setErroExtra('')
    setConfirmarGratisExtra(false)
    setGrupoAberto(grupoId)
  }

  function abrirModalExtraEditar(grupoId: string, item: Adicional) {
    if (!abaExtras) return
    setModalExtra({
      tipo: abaExtras,
      modo: 'editar',
      grupoId,
      itemId: item.id,
    })
    setFormExtraNome(item.nome)
    setFormExtraDescricao(item.descricao)
    setFormExtraMin(String(item.minEscolhas))
    setFormExtraMax(String(item.maxEscolhas))
    setFormExtraFotoImageUrl(item.imageUrl ?? null)
    setFormExtraFotoUrl(item.fotoUrl ?? null)
    setFormExtraTamanhos(
      item.tamanhos.length
        ? item.tamanhos.map(tamanhoParaForm)
        : [tamanhoFormVazio()],
    )
    setPainelFotosPara(null)
    setErroExtra('')
    setConfirmarGratisExtra(false)
    setMenuItemAberto(null)
  }

  function fecharModalExtra() {
    if (salvandoExtra) return
    setModalExtra(null)
    setPainelFotosPara(null)
    limparFotoExtraForm()
    setErroExtra('')
    setConfirmarGratisExtra(false)
  }

  function atualizarTamanhoExtraForm(
    id: string,
    campo: Exclude<keyof TamanhoForm, 'id'>,
    valor: string,
  ) {
    setFormExtraTamanhos((atual) =>
      atual.map((t) => (t.id === id ? { ...t, [campo]: valor } : t)),
    )
    if (confirmarGratisExtra) setConfirmarGratisExtra(false)
  }

  function montarTamanhosExtra(): Tamanho[] | null {
    const custosInvalidos = formExtraTamanhos.some((t) => {
      const texto = t.custoTexto.trim()
      if (!texto) return false
      const custo = parsePreco(texto)
      return !Number.isFinite(custo) || custo < 0
    })
    if (custosInvalidos) {
      setErroExtra('Informe um custo médio válido ou deixe em branco.')
      return null
    }

    const tamanhos: Tamanho[] = formExtraTamanhos.map((t) => {
      const custoTexto = t.custoTexto.trim()
      const custoBruto = custoTexto ? parsePreco(custoTexto) : null
      return {
        id: t.id,
        nome:
          t.nome.trim() ||
          (formExtraTamanhos.length === 1 ? 'Único' : ''),
        codigo: t.codigo.trim().toUpperCase(),
        codigoBarras: t.codigoBarras.trim() || null,
        custoMedioCentavos:
          custoBruto !== null && Number.isFinite(custoBruto) ? custoBruto : null,
        precoCentavos: parsePreco(t.precoTexto),
        pausado: false,
      }
    })

    if (tamanhos.some((t) => !t.nome)) {
      setErroExtra('Todos os tamanhos precisam de um nome.')
      return null
    }
    if (
      tamanhos.some(
        (t) => !Number.isFinite(t.precoCentavos) || t.precoCentavos < 0,
      )
    ) {
      setErroExtra('Informe um preço válido para cada tamanho.')
      return null
    }
    if (
      new Set(tamanhos.map((t) => t.nome.toLowerCase())).size !==
      tamanhos.length
    ) {
      setErroExtra('Não pode haver tamanhos com o mesmo nome.')
      return null
    }
    const codigosInformados = tamanhos
      .map((t) => t.codigo.toLowerCase())
      .filter(Boolean)
    if (new Set(codigosInformados).size !== codigosInformados.length) {
      setErroExtra('Não pode haver tamanhos com o mesmo código.')
      return null
    }
    return tamanhos
  }

  async function criarExtraComTamanhos(tamanhos: Tamanho[]) {
    if (!modalExtra) return
    const minEscolhas = parseEscolhas(formExtraMin)
    const maxEscolhas = parseEscolhas(formExtraMax)
    if (minEscolhas == null) {
      setErroExtra('Mín. de escolhas inválido (inteiro ≥ 0).')
      return
    }
    if (maxEscolhas == null || maxEscolhas < 1) {
      setErroExtra('Máx. de escolhas inválido (inteiro ≥ 1).')
      return
    }
    if (minEscolhas > maxEscolhas) {
      setErroExtra('Mínimo não pode ser maior que o máximo.')
      return
    }

    setSalvandoExtra(true)
    setErroExtra('')
    try {
      const criado = await criarExtra({
        grupoExtraId: modalExtra.grupoId,
        nome: formExtraNome.trim(),
        descricao: formExtraDescricao.trim() || null,
        imageUrl: formExtraFotoImageUrl,
        minEscolhas,
        maxEscolhas,
        tamanhos: tamanhos.map((t) => ({
          nome: t.nome,
          precoCentavos: t.precoCentavos,
          ...(t.codigo ? { codigo: t.codigo } : {}),
          codigoBarras: t.codigoBarras,
          custoMedioCentavos: t.custoMedioCentavos,
        })),
      })
      const novo = extraDaApi(criado)
      const setter =
        modalExtra.tipo === 'complementos'
          ? setGruposComplementos
          : setGruposAdicionais
      setter((atual) =>
        atual.map((g) =>
          g.id === modalExtra.grupoId
            ? { ...g, itens: [...g.itens, novo] }
            : g,
        ),
      )
      setGrupoAberto(modalExtra.grupoId)
      setModalExtra(null)
      limparFotoExtraForm()
      setConfirmarGratisExtra(false)
    } catch (err) {
      setErroExtra(mensagemErroApi(err, 'Não foi possível criar o item.'))
    } finally {
      setSalvandoExtra(false)
    }
  }

  async function salvarExtraEditado(tamanhos: Tamanho[]) {
    if (!modalExtra?.itemId) return
    const itemId = modalExtra.itemId
    const grupoId = modalExtra.grupoId
    const itemAtual = (
      modalExtra.tipo === 'complementos'
        ? gruposComplementos
        : gruposAdicionais
    )
      .find((g) => g.id === grupoId)
      ?.itens.find((i) => i.id === itemId)
    if (!itemAtual) {
      setErroExtra('Item não encontrado na lista.')
      return
    }

    const minEscolhas = parseEscolhas(formExtraMin)
    const maxEscolhas = parseEscolhas(formExtraMax)
    if (minEscolhas == null) {
      setErroExtra('Mín. de escolhas inválido (inteiro ≥ 0).')
      return
    }
    if (maxEscolhas == null || maxEscolhas < 1) {
      setErroExtra('Máx. de escolhas inválido (inteiro ≥ 1).')
      return
    }
    if (minEscolhas > maxEscolhas) {
      setErroExtra('Mínimo não pode ser maior que o máximo.')
      return
    }

    setSalvandoExtra(true)
    setErroExtra('')
    try {
      await atualizarExtra(itemId, {
        nome: formExtraNome.trim(),
        descricao: formExtraDescricao.trim() || null,
        imageUrl: formExtraFotoImageUrl,
        minEscolhas,
        maxEscolhas,
      })

      const idsNoForm = new Set(
        tamanhos
          .map((t) => idTamanhoDaApi(t.id))
          .filter((id): id is number => id != null)
          .map(String),
      )

      for (const antigo of itemAtual.tamanhos) {
        if (!idsNoForm.has(antigo.id)) {
          await removerTamanhoExtra(itemId, antigo.id)
        }
      }

      for (const t of tamanhos) {
        const apiId = idTamanhoDaApi(t.id)
        if (apiId != null) {
          await atualizarTamanhoExtra(itemId, apiId, {
            nome: t.nome,
            precoCentavos: t.precoCentavos,
            codigoBarras: t.codigoBarras,
            custoMedioCentavos: t.custoMedioCentavos,
          })
        } else {
          await criarTamanhoExtra(itemId, {
            nome: t.nome,
            precoCentavos: t.precoCentavos,
            ...(t.codigo ? { codigo: t.codigo } : {}),
            codigoBarras: t.codigoBarras,
            custoMedioCentavos: t.custoMedioCentavos,
          })
        }
      }

      await carregarGruposExtras()
      setGrupoAberto(grupoId)
      setModalExtra(null)
      limparFotoExtraForm()
      setConfirmarGratisExtra(false)
    } catch (err) {
      setErroExtra(mensagemErroApi(err, 'Não foi possível salvar o item.'))
    } finally {
      setSalvandoExtra(false)
    }
  }

  function salvarExtra(e: React.FormEvent) {
    e.preventDefault()
    if (!modalExtra || salvandoExtra) return
    const nome = formExtraNome.trim()
    if (nome.length < 2) {
      setErroExtra('Informe um nome com pelo menos 2 caracteres.')
      setConfirmarGratisExtra(false)
      return
    }
    const tamanhos = montarTamanhosExtra()
    if (!tamanhos) {
      setConfirmarGratisExtra(false)
      return
    }
    if (tamanhos.some((t) => t.precoCentavos === 0) && !confirmarGratisExtra) {
      setErroExtra('')
      setConfirmarGratisExtra(true)
      return
    }
    if (modalExtra.modo === 'editar') void salvarExtraEditado(tamanhos)
    else void criarExtraComTamanhos(tamanhos)
  }

  function alternarPausaGrupo(id: string) {
    const grupo = gruposExtras.find((g) => g.id === id)
    if (!grupo) return
    void (async () => {
      try {
        const atualizado = await atualizarGrupoExtra(id, {
          status: grupo.pausado,
        })
        const ui = grupoDaApi(atualizado)
        atualizarGruposExtras((atual) =>
          atual.map((g) => (g.id === id ? ui : g)),
        )
      } catch (err) {
        setErroListaExtras(
          mensagemErroApi(err, 'Não foi possível atualizar o grupo.'),
        )
      }
    })()
  }

  function alternarPausaItemExtra(grupoId: string, itemId: string) {
    const item = gruposExtras
      .find((g) => g.id === grupoId)
      ?.itens.find((a) => a.id === itemId)
    if (!item) return
    void (async () => {
      try {
        const atualizado = await atualizarExtra(itemId, {
          status: item.pausado,
        })
        const ui = extraDaApi(atualizado)
        atualizarGruposExtras((atual) =>
          atual.map((g) =>
            g.id === grupoId
              ? {
                  ...g,
                  itens: g.itens.map((a) => (a.id === itemId ? ui : a)),
                }
              : g,
          ),
        )
      } catch (err) {
        setErroListaExtras(
          mensagemErroApi(err, 'Não foi possível atualizar o item.'),
        )
      }
    })()
  }

  function alternarPausaTamanhoExtra(
    grupoId: string,
    itemId: string,
    tamanhoId: string,
  ) {
    const tamanho = gruposExtras
      .find((g) => g.id === grupoId)
      ?.itens.find((a) => a.id === itemId)
      ?.tamanhos.find((t) => t.id === tamanhoId)
    if (!tamanho) return
    void (async () => {
      try {
        const atualizado = await atualizarTamanhoExtra(itemId, tamanhoId, {
          status: tamanho.pausado,
        })
        const ui = tamanhoExtraDaApi(atualizado)
        atualizarGruposExtras((atual) =>
          atual.map((g) =>
            g.id === grupoId
              ? {
                  ...g,
                  itens: g.itens.map((a) =>
                    a.id === itemId
                      ? {
                          ...a,
                          tamanhos: a.tamanhos.map((t) =>
                            t.id === tamanhoId ? ui : t,
                          ),
                        }
                      : a,
                  ),
                }
              : g,
          ),
        )
      } catch (err) {
        setErroListaExtras(
          mensagemErroApi(err, 'Não foi possível atualizar o tamanho.'),
        )
      }
    })()
  }

  function excluirGrupo(id: string) {
    const grupo = gruposExtras.find((g) => g.id === id)
    if (!grupo) return
    setModalConfirmacao({
      titulo: 'Excluir grupo',
      mensagem: `Excluir o grupo "${grupo.nome}"${grupo.itens.length ? ` e seus ${grupo.itens.length} ${rotuloExtras}` : ''}?`,
      confirmarLabel: 'Excluir',
      onConfirmar: () => {
        void (async () => {
          try {
            await removerGrupoExtra(id)
            atualizarGruposExtras((atual) => atual.filter((g) => g.id !== id))
            setGrupoAberto((aberto) => (aberto === id ? null : aberto))
            setModalConfirmacao(null)
          } catch (err) {
            setModalConfirmacao(null)
            setErroListaExtras(
              mensagemErroApi(err, 'Não foi possível excluir o grupo.'),
            )
          }
        })()
      },
    })
  }

  function excluirItemExtra(grupoId: string, itemId: string) {
    const grupo = gruposExtras.find((g) => g.id === grupoId)
    const item = grupo?.itens.find((a) => a.id === itemId)
    if (!item) return
    setModalConfirmacao({
      titulo: `Excluir ${rotuloExtra}`,
      mensagem: `Excluir "${item.nome}"?`,
      confirmarLabel: 'Excluir',
      onConfirmar: () => {
        void (async () => {
          try {
            await removerExtra(itemId)
            atualizarGruposExtras((atual) =>
              atual.map((g) =>
                g.id === grupoId
                  ? { ...g, itens: g.itens.filter((a) => a.id !== itemId) }
                  : g,
              ),
            )
            setModalConfirmacao(null)
          } catch (err) {
            setModalConfirmacao(null)
            setErroListaExtras(
              mensagemErroApi(err, 'Não foi possível excluir o item.'),
            )
          }
        })()
      },
    })
  }

  const produtosParaExclusao = categorias.flatMap((c) =>
    c.itens.map((item) => ({
      id: item.id,
      nome: item.nome,
      categoriaId: c.id,
    })),
  )

  // * ─────────────────────────────────────────────────────────────
  // * DRAG & DROP — categorias persistem ordem na API; itens só local
  // * ─────────────────────────────────────────────────────────────

  function onDragStart(alvo: DragAlvo) {
    setArrastando(alvo)
  }

  function onDragEnd() {
    setArrastando(null)
  }

  /**
   * Drop de categoria: reordena na UI na hora e persiste `ordem` (1..n) na API.
   * Se qualquer PUT falhar, mostra erro e recarrega a lista do servidor.
   */
  function onDropCategoria(destinoId: string) {
    if (!arrastando || arrastando.tipo !== 'categoria') return
    const origemId = arrastando.id
    setArrastando(null)
    setCategorias((atual) => {
      const reordenada = reordenar(atual, origemId, destinoId)
      void Promise.all(
        reordenada.map((cat, index) =>
          atualizarCategoria(cat.id, { ordem: index + 1 }).then((api) => {
            setCategorias((lista) =>
              lista.map((c) =>
                c.id === String(api.id) ? categoriaDaApi(api, c.itens) : c,
              ),
            )
          }),
        ),
      ).catch((err) => {
        setErroListaCategorias(
          mensagemErroApi(
            err,
            'Não foi possível salvar a ordem das categorias.',
          ),
        )
        void carregarCategorias(true)
      })
      return reordenada.map((cat, index) => ({ ...cat, ordem: index + 1 }))
    })
  }

  function onDropItem(categoriaId: string, destinoId: string) {
    if (!arrastando || arrastando.tipo !== 'item') return
    if (arrastando.categoriaId !== categoriaId) return
    setCategorias((atual) =>
      atual.map((cat) =>
        cat.id === categoriaId
          ? {
              ...cat,
              itens: reordenar(cat.itens, arrastando.id, destinoId),
            }
          : cat,
      ),
    )
    setArrastando(null)
  }

  // * ─────────────────────────────────────────────────────────────
  // * RENDER
  // * ─────────────────────────────────────────────────────────────

  return (
    <div className="cardapio-page">
      {/* * Header + CTA principal conforme a aba ativa */}
      <header className="cardapio-topo">
        <div>
          <h1>Catálogo</h1>
          <p>
            Organize por listas. Arraste pelo ícone à esquerda para mudar a ordem.
          </p>
        </div>
        <div className="cardapio-acoes">
          {aba === 'produtos' ? (
            <button type="button" className="btn btn-pri" onClick={abrirModalCategoria}>
              Nova categoria
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-pri"
              onClick={abrirModalGrupoCriar}
            >
              Novo grupo
            </button>
          )}
        </div>
      </header>

      {/* * Abas + toggle lista/cards */}
      <div className="cardapio-toolbar">
        <nav className="cardapio-abas" aria-label="Seções do catálogo">
          <button
            type="button"
            className={aba === 'produtos' ? 'ativa' : ''}
            aria-pressed={aba === 'produtos'}
            onClick={() => setAba('produtos')}
          >
            Produtos
          </button>
          <button
            type="button"
            className={aba === 'adicionais' ? 'ativa' : ''}
            aria-pressed={aba === 'adicionais'}
            onClick={() => {
              setAba('adicionais')
              setGrupoAberto((aberto) =>
                aberto && gruposAdicionais.some((g) => g.id === aberto)
                  ? aberto
                  : (gruposAdicionais[0]?.id ?? null),
              )
            }}
          >
            Grupo de adicionais
          </button>
          <button
            type="button"
            className={aba === 'complementos' ? 'ativa' : ''}
            aria-pressed={aba === 'complementos'}
            onClick={() => {
              setAba('complementos')
              setGrupoAberto((aberto) =>
                aberto && gruposComplementos.some((g) => g.id === aberto)
                  ? aberto
                  : (gruposComplementos[0]?.id ?? null),
              )
            }}
          >
            Grupo de complementos
          </button>
        </nav>

        <div
          className="vista-toggle"
          role="group"
          aria-label="Visualização dos itens"
        >
          <button
            type="button"
            className={vistaItens === 'lista' ? 'ativa' : ''}
            aria-pressed={vistaItens === 'lista'}
            onClick={() => setVistaItens('lista')}
            title="Lista"
          >
            Lista
          </button>
          <button
            type="button"
            className={vistaItens === 'cards' ? 'ativa' : ''}
            aria-pressed={vistaItens === 'cards'}
            onClick={() => setVistaItens('cards')}
            title="Cards"
          >
            Cards
          </button>
        </div>
      </div>

      {/* * Lista de grupos (adicionais / complementos) */}
      {abaExtras ? (
        carregandoExtras ? (
          <div className="cardapio-vazio">
            <h2>Carregando {rotuloExtras}…</h2>
          </div>
        ) : erroListaExtras ? (
          <div className="cardapio-vazio" role="alert">
            <h2>Erro ao carregar</h2>
            <p>{erroListaExtras}</p>
            <button
              type="button"
              className="btn btn-pri"
              onClick={() => void carregarGruposExtras()}
            >
              Tentar de novo
            </button>
          </div>
        ) : gruposExtras.length === 0 ? (
          <div className="cardapio-vazio">
            <h2>Nenhum grupo ainda</h2>
            <p>
              Crie um grupo para organizar {rotuloExtras} por categoria.
            </p>
            <button
              type="button"
              className="btn btn-pri"
              onClick={abrirModalGrupoCriar}
            >
              Criar primeiro grupo
            </button>
          </div>
        ) : (
          <ul className="categorias-lista">
            {gruposExtras.map((grupo) => {
              const aberto = grupoAberto === grupo.id
              const menuGrupoId = `${abaExtras}:grupo:${grupo.id}`
              return (
                <li
                  key={grupo.id}
                  className={`categoria-bloco${grupo.pausado ? ' pausado' : ''}`}
                >
                  <div className="categoria-linha">
                    <button
                      type="button"
                      className="drag-handle"
                      draggable
                      aria-label={`Mover grupo ${grupo.nome}`}
                      title="Segure e arraste para reordenar"
                    >
                      <span aria-hidden="true">⠿</span>
                    </button>

                    <button
                      type="button"
                      className="categoria-toggle"
                      aria-expanded={aberto}
                      onClick={() =>
                        setGrupoAberto((id) => (id === grupo.id ? null : grupo.id))
                      }
                    >
                      <span className="categoria-seta" aria-hidden="true">
                        {aberto ? '▾' : '▸'}
                      </span>
                      <span className="categoria-nome">{grupo.nome}</span>
                      <span className="tag">{grupo.itens.length}</span>
                      <span
                        className="tag tag-limites"
                        title="Mín. / máx. de escolhas do grupo"
                      >
                        {grupo.minEscolhas}–{grupo.maxEscolhas}
                      </span>
                      {grupo.pausado ? (
                        <span className="badge-pausado">Pausado</span>
                      ) : null}
                    </button>

                    <div className="categoria-acoes">
                      <button
                        type="button"
                        className="btn"
                        title={`Em: ${grupo.categoriaIds.map((id) => nomeCategoria(id)).join(', ') || '—'} · Exceto: ${grupo.exclusoesProdutoIds.map((id) => buscarNomeProduto(id)).join(', ') || 'nenhuma'}`}
                      >
                        Exclusões
                      </button>
                      <button
                        type="button"
                        className="btn btn-pri"
                        onClick={() => abrirModalExtraCriar(grupo.id)}
                      >
                        Criar {rotuloExtra}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-pausa${grupo.pausado ? ' ativo' : ''}`}
                        onClick={() => alternarPausaGrupo(grupo.id)}
                      >
                        {grupo.pausado ? 'Despausar' : 'Pausar'}
                      </button>
                      <div
                        className="item-menu"
                        ref={
                          menuItemAberto === menuGrupoId ? menuRef : undefined
                        }
                      >
                        <button
                          type="button"
                          className="btn-mais"
                          aria-label={`Mais ações de ${grupo.nome}`}
                          aria-expanded={menuItemAberto === menuGrupoId}
                          onClick={() =>
                            setMenuItemAberto((id) =>
                              id === menuGrupoId ? null : menuGrupoId,
                            )
                          }
                        >
                          <span aria-hidden="true">⋮</span>
                        </button>
                        {menuItemAberto === menuGrupoId ? (
                          <div className="item-menu-painel" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="item-menu-acao"
                              onClick={() => abrirModalGrupoEditar(grupo)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="item-menu-acao perigo"
                              onClick={() => {
                                setMenuItemAberto(null)
                                excluirGrupo(grupo.id)
                              }}
                            >
                              Excluir
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {aberto ? (
                    <ul
                      className={
                        vistaItens === 'cards' ? 'itens-grade' : 'itens-lista'
                      }
                    >
                      {grupo.itens.length === 0 ? (
                        <li className="item-vazio">
                          Nenhum {rotuloExtra} neste grupo.
                        </li>
                      ) : (
                        grupo.itens.map((item) => {
                          const menuAberto = menuItemAberto === item.id
                          return (
                            <li
                              key={item.id}
                              className={`item-linha${vistaItens === 'cards' ? ' item-card' : ''}${item.pausado ? ' pausado' : ''}`}
                            >
                              <button
                                type="button"
                                className="drag-handle"
                                draggable
                                aria-label={`Mover ${item.nome}`}
                                title="Segure e arraste para reordenar"
                              >
                                <span aria-hidden="true">⠿</span>
                              </button>

                              <div
                                className="item-foto"
                                aria-label={`Foto de ${item.nome}`}
                                role="img"
                              >
                                {item.fotoUrl ? (
                                  <img src={item.fotoUrl} alt="" />
                                ) : (
                                  <span
                                    className="item-foto-placeholder"
                                    aria-hidden="true"
                                  >
                                    +
                                  </span>
                                )}
                              </div>

                              <div className="item-info">
                                <div className="item-textos">
                                  <div className="item-topo">
                                    <span className="item-nome">{item.nome}</span>
                                    <span
                                      className="tag tag-limites"
                                      title="Mín. / máx. por item"
                                    >
                                      {item.minEscolhas}–{item.maxEscolhas}
                                    </span>
                                    {item.pausado ? (
                                      <div className="item-badges">
                                        <span className="badge-pausado">Pausado</span>
                                      </div>
                                    ) : null}
                                  </div>
                                  <p className="item-descricao">
                                    {item.descricao || 'Sem descrição'}
                                  </p>
                                </div>
                              </div>

                              <PrecosChips
                                tamanhos={item.tamanhos}
                                onTogglePausa={(tamanhoId) =>
                                  alternarPausaTamanhoExtra(
                                    grupo.id,
                                    item.id,
                                    tamanhoId,
                                  )
                                }
                              />

                              <button
                                type="button"
                                className={`btn btn-pausa${item.pausado ? ' ativo' : ''}`}
                                onClick={() =>
                                  alternarPausaItemExtra(grupo.id, item.id)
                                }
                              >
                                {item.pausado ? 'Despausar' : 'Pausar'}
                              </button>

                              <div
                                className="item-menu"
                                ref={menuAberto ? menuRef : undefined}
                              >
                                <button
                                  type="button"
                                  className="btn-mais"
                                  aria-label={`Mais ações de ${item.nome}`}
                                  aria-expanded={menuAberto}
                                  onClick={() =>
                                    setMenuItemAberto((id) =>
                                      id === item.id ? null : item.id,
                                    )
                                  }
                                >
                                  <span aria-hidden="true">⋮</span>
                                </button>
                                {menuAberto ? (
                                  <div className="item-menu-painel" role="menu">
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="item-menu-acao"
                                      onClick={() =>
                                        abrirModalExtraEditar(grupo.id, item)
                                      }
                                    >
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="item-menu-acao perigo"
                                      onClick={() => {
                                        setMenuItemAberto(null)
                                        excluirItemExtra(grupo.id, item.id)
                                      }}
                                    >
                                      Excluir
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </li>
                          )
                        })
                      )}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )
      ) : carregandoCategorias ? (
        // * Lista de categorias / produtos (aba Produtos)
        <div className="cardapio-vazio">
          <h2>Carregando categorias…</h2>
          <p>Buscando dados em {API_BASE}/categorias.</p>
        </div>
      ) : erroListaCategorias ? (
        <div className="cardapio-vazio">
          <h2>Não foi possível carregar</h2>
          <p>{erroListaCategorias}</p>
          <button
            type="button"
            className="btn btn-pri"
            onClick={() => void carregarCategorias(true)}
          >
            Tentar de novo
          </button>
        </div>
      ) : categorias.length === 0 ? (
        <div className="cardapio-vazio">
          <h2>Nenhuma categoria ainda</h2>
          <p>Comece criando uma categoria para organizar lanches, bebidas e combos.</p>
          <button type="button" className="btn btn-pri" onClick={abrirModalCategoria}>
            Criar primeira categoria
          </button>
        </div>
      ) : (
        <ul className="categorias-lista">
          {categorias.map((categoria) => {
            const aberta = categoriaAberta === categoria.id
            const arrastandoEsta =
              arrastando?.tipo === 'categoria' && arrastando.id === categoria.id

            return (
              <li
                key={categoria.id}
                className={`categoria-bloco${arrastandoEsta ? ' arrastando' : ''}${categoria.pausado ? ' pausado' : ''}`}
                onDragOver={(e) => {
                  if (arrastando?.tipo === 'categoria') e.preventDefault()
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  onDropCategoria(categoria.id)
                }}
              >
                <div className="categoria-linha">
                  <button
                    type="button"
                    className="drag-handle"
                    draggable
                    aria-label={`Mover categoria ${categoria.nome}`}
                    title="Segure e arraste para reordenar"
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      onDragStart({ tipo: 'categoria', id: categoria.id })
                    }}
                    onDragEnd={onDragEnd}
                  >
                    <span aria-hidden="true">⠿</span>
                  </button>

                  <button
                    type="button"
                    className="categoria-toggle"
                    aria-expanded={aberta}
                    onClick={() =>
                      setCategoriaAberta((id) =>
                        id === categoria.id ? null : categoria.id,
                      )
                    }
                  >
                    <span className="categoria-seta" aria-hidden="true">
                      {aberta ? '▾' : '▸'}
                    </span>
                    <span className="categoria-nome">{categoria.nome}</span>
                    <span className="tag">{categoria.itens.length}</span>
                    {categoria.pausado ? (
                      <span className="badge-pausado">Pausada</span>
                    ) : null}
                  </button>

                  <div className="categoria-acoes">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => abrirModalProduto('combo', categoria.id)}
                    >
                      Criar combo
                    </button>
                    <button
                      type="button"
                      className="btn btn-pri"
                      onClick={() => abrirModalProduto('item', categoria.id)}
                    >
                      Criar item
                    </button>
                    <button
                      type="button"
                      className={`btn btn-pausa${categoria.pausado ? ' ativo' : ''}`}
                      onClick={() => alternarPausaCategoria(categoria.id)}
                    >
                      {categoria.pausado ? 'Despausar' : 'Pausar'}
                    </button>
                    <div
                      className="item-menu"
                      ref={
                        menuItemAberto === `cat:${categoria.id}`
                          ? menuRef
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        className="btn-mais"
                        aria-label={`Mais ações de ${categoria.nome}`}
                        aria-expanded={menuItemAberto === `cat:${categoria.id}`}
                        onClick={() =>
                          setMenuItemAberto((id) =>
                            id === `cat:${categoria.id}`
                              ? null
                              : `cat:${categoria.id}`,
                          )
                        }
                      >
                        <span aria-hidden="true">⋮</span>
                      </button>
                      {menuItemAberto === `cat:${categoria.id}` ? (
                        <div className="item-menu-painel" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className="item-menu-acao"
                            onClick={() =>
                              abrirModalCategoriaEditar(categoria)
                            }
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="item-menu-acao perigo"
                            onClick={() => {
                              setMenuItemAberto(null)
                              excluirCategoria(categoria.id)
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

                {aberta ? (
                  <ul
                    className={
                      vistaItens === 'cards' ? 'itens-grade' : 'itens-lista'
                    }
                  >
                    {categoria.itens.length === 0 ? (
                      <li className="item-vazio">Nenhum item nesta categoria.</li>
                    ) : (
                      categoria.itens.map((item) => {
                        const arrastandoItem =
                          arrastando?.tipo === 'item' && arrastando.id === item.id
                        const menuAberto = menuItemAberto === item.id

                        return (
                          <li
                            key={item.id}
                            className={`item-linha${vistaItens === 'cards' ? ' item-card' : ''}${arrastandoItem ? ' arrastando' : ''}${item.pausado ? ' pausado' : ''}`}
                            onDragOver={(e) => {
                              if (
                                arrastando?.tipo === 'item' &&
                                arrastando.categoriaId === categoria.id
                              ) {
                                e.preventDefault()
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              onDropItem(categoria.id, item.id)
                            }}
                          >
                            <button
                              type="button"
                              className="drag-handle"
                              draggable
                              aria-label={`Mover ${item.nome}`}
                              title="Segure e arraste para reordenar"
                              onDragStart={(e) => {
                                e.stopPropagation()
                                e.dataTransfer.effectAllowed = 'move'
                                onDragStart({
                                  tipo: 'item',
                                  categoriaId: categoria.id,
                                  id: item.id,
                                })
                              }}
                              onDragEnd={onDragEnd}
                            >
                              <span aria-hidden="true">⠿</span>
                            </button>

                            <div
                              className="item-foto"
                              aria-label={`Foto de ${item.nome}`}
                              role="img"
                            >
                              {item.fotoUrl ? (
                                <img src={item.fotoUrl} alt="" />
                              ) : (
                                <span className="item-foto-placeholder" aria-hidden="true">
                                  +
                                </span>
                              )}
                            </div>

                            <div className="item-info">
                              <div className="item-textos">
                                <div className="item-topo">
                                  <span className="item-nome">{item.nome}</span>
                                  <div className="item-badges">
                                    <span
                                      className={`badge-modo ${item.modo === 'preparo' ? 'preparo' : 'pronto'}`}
                                    >
                                      {item.modo === 'preparo'
                                        ? 'Exige preparo'
                                        : 'Pronto p/ venda'}
                                    </span>
                                    {item.tipo === 'combo' ? (
                                      <span className="badge-combo">Combo</span>
                                    ) : null}
                                    {item.pausado ? (
                                      <span className="badge-pausado">Pausado</span>
                                    ) : null}
                                  </div>
                                </div>
                                <p className="item-descricao">
                                  {item.descricao || 'Sem descrição'}
                                </p>
                              </div>
                            </div>

                            <PrecosChips
                              tamanhos={item.tamanhos}
                              onTogglePausa={(tamanhoId) =>
                                alternarPausaTamanhoItem(
                                  categoria.id,
                                  item.id,
                                  tamanhoId,
                                )
                              }
                            />

                            <button
                              type="button"
                              className={`btn btn-pausa${item.pausado ? ' ativo' : ''}`}
                              onClick={() => alternarPausaItem(categoria.id, item.id)}
                            >
                              {item.pausado ? 'Despausar' : 'Pausar'}
                            </button>

                            <div
                              className="item-menu"
                              ref={menuAberto ? menuRef : undefined}
                            >
                              <button
                                type="button"
                                className="btn-mais"
                                aria-label={`Mais ações de ${item.nome}`}
                                aria-expanded={menuAberto}
                                onClick={() =>
                                  setMenuItemAberto((id) =>
                                    id === item.id ? null : item.id,
                                  )
                                }
                              >
                                <span aria-hidden="true">⋮</span>
                              </button>
                              {menuAberto ? (
                                <div className="item-menu-painel" role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="item-menu-acao"
                                    onClick={() =>
                                      abrirModalProdutoEditar(
                                        categoria.id,
                                        item,
                                      )
                                    }
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="item-menu-acao perigo"
                                    onClick={() => {
                                      setMenuItemAberto(null)
                                      excluirItem(categoria.id, item.id)
                                    }}
                                  >
                                    Excluir
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </li>
                        )
                      })
                    )}
                  </ul>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      {/*
        Modal criar/editar categoria.
        Submit → salvarCategoria (valida nome, checa duplicata, POST/PUT).
        Clique fora do painel (overlay) fecha sem salvar.
      */}
      {modalCategoriaAberto ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharModalCategoria()
          }}
        >
          <form className="modal-painel" onSubmit={salvarCategoria} role="dialog" aria-modal="true" aria-labelledby="modal-categoria-titulo">
            <header className="modal-cab">
              <h2 id="modal-categoria-titulo">
                {categoriaEditandoId ? 'Editar categoria' : 'Nova categoria'}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={fecharModalCategoria}
                aria-label="Fechar"
              >
                Fechar
              </button>
            </header>

            <label className="fld">
              <span>Nome</span>
              <input
                ref={inputCategoriaRef}
                value={nomeCategoriaNova}
                onChange={(e) => {
                  const valor = e.target.value
                  setNomeCategoriaNova(valor)
                  const conflito = buscarCategoriaComMesmoNome(valor)
                  setErroCategoria(
                    conflito ? mensagemNomeCategoriaDuplicado(conflito) : '',
                  )
                }}
                placeholder="Ex: Pastéis, Bebidas, Lanches…"
                maxLength={60}
              />
            </label>

            {erroCategoria ? (
              <p className="modal-erro" role="alert">
                {erroCategoria}
              </p>
            ) : null}

            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={fecharModalCategoria}
                disabled={salvandoCategoria}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-pri"
                disabled={
                  salvandoCategoria ||
                  Boolean(buscarCategoriaComMesmoNome(nomeCategoriaNova))
                }
              >
                {salvandoCategoria
                  ? 'Salvando…'
                  : categoriaEditandoId
                    ? 'Salvar'
                    : 'Criar categoria'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {/* * Modal: criar / editar produto (item/combo) */}
      {modalProduto ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharModalProduto()
          }}
        >
          <form
            className="modal-painel modal-painel-largo"
            onSubmit={salvarProduto}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-produto-titulo"
          >
            <header className="modal-cab">
              <h2 id="modal-produto-titulo">
                {modalProduto.modo === 'editar'
                  ? modalProduto.tipo === 'combo'
                    ? 'Editar combo'
                    : 'Editar item'
                  : modalProduto.tipo === 'combo'
                    ? 'Novo combo'
                    : 'Novo item'}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={fecharModalProduto}
                aria-label="Fechar"
              >
                Fechar
              </button>
            </header>

            <div className="foto-produto-campo">
              <button
                type="button"
                className="foto-produto-preview"
                onClick={() => setPainelFotosPara('produto')}
                aria-label={
                  formFotoUrl
                    ? 'Trocar foto do produto'
                    : 'Adicionar foto do produto'
                }
              >
                {formFotoUrl ? (
                  <img src={formFotoUrl} alt="" />
                ) : (
                  <span className="foto-produto-placeholder" aria-hidden="true">
                    +
                  </span>
                )}
              </button>
              <div className="foto-produto-acoes">
                <span className="foto-produto-label">Foto do produto</span>
                <span className="foto-produto-hint">
                  Quadrada {FOTO_PRODUTO.ladoPx}×{FOTO_PRODUTO.ladoPx} px (1:1),
                  WebP até 500 KB. Escolha uma imagem da galeria ou adicione
                  nova (original até 10 MB).
                </span>
                <div className="foto-produto-botoes">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setPainelFotosPara('produto')}
                  >
                    {formFotoUrl ? 'Trocar foto' : 'Adicionar imagem'}
                  </button>
                  {formFotoUrl ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={removerFotoProduto}
                    >
                      Remover
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <label className="fld">
              <span>Nome</span>
              <input
                ref={inputProdutoRef}
                value={formNomeProduto}
                onChange={(e) => {
                  setFormNomeProduto(e.target.value)
                  if (erroProduto) setErroProduto('')
                  if (confirmarGratis) setConfirmarGratis(false)
                }}
                placeholder={
                  modalProduto.tipo === 'combo'
                    ? 'Ex: Combo Família'
                    : 'Ex: Pastel Frango Catupiry'
                }
                maxLength={80}
              />
            </label>

            <label className="fld">
              <span>Descrição</span>
              <textarea
                value={formDescricaoProduto}
                onChange={(e) => setFormDescricaoProduto(e.target.value)}
                placeholder="Como o produto é feito, ingredientes, observação…"
                rows={3}
                maxLength={240}
              />
            </label>

            <label className="fld">
              <span>Tipo de venda</span>
              <select
                value={formModoProduto}
                onChange={(e) => setFormModoProduto(e.target.value as ModoProduto)}
              >
                <option value="preparo">Exige preparo</option>
                <option value="pronto">Pronto p/ venda</option>
              </select>
            </label>

            <div className="tamanhos-bloco">
              <div className="tamanhos-cab">
                <h3>Tamanhos, códigos, custo e preços</h3>
                <button type="button" className="btn" onClick={adicionarTamanhoForm}>
                  + Adicionar tamanho
                </button>
              </div>
              <ul className="tamanhos-lista">
                {formTamanhos.map((tamanho, index) => {
                  return (
                    <li key={tamanho.id} className="tamanho-linha">
                      <label className="fld">
                        <span>
                          Nome {formTamanhos.length === 1 ? '(opcional)' : ''}
                        </span>
                        <input
                          value={tamanho.nome}
                          onChange={(e) =>
                            atualizarTamanhoForm(
                              tamanho.id,
                              'nome',
                              e.target.value,
                            )
                          }
                          placeholder={
                            formTamanhos.length === 1
                              ? 'Único'
                              : index === 0
                                ? 'P'
                                : index === 1
                                  ? 'M'
                                  : 'G'
                          }
                        />
                      </label>
                      <label className="fld">
                        <span>Código (opcional)</span>
                        <input
                          value={tamanho.codigo}
                          onChange={(e) => {
                            atualizarTamanhoForm(
                              tamanho.id,
                              'codigo',
                              e.target.value.toUpperCase(),
                            )
                            if (erroProduto) setErroProduto('')
                          }}
                          placeholder="Auto"
                          maxLength={32}
                        />
                      </label>
                      <label className="fld">
                        <span>Código de barras</span>
                        <input
                          value={tamanho.codigoBarras}
                          onChange={(e) =>
                            atualizarTamanhoForm(
                              tamanho.id,
                              'codigoBarras',
                              e.target.value.replace(/\D/g, ''),
                            )
                          }
                          placeholder="7891000100011"
                          inputMode="numeric"
                          maxLength={48}
                        />
                      </label>
                      <label className="fld">
                        <span>Custo médio (opcional)</span>
                        <input
                          inputMode="decimal"
                          value={tamanho.custoTexto}
                          onChange={(e) =>
                            atualizarTamanhoForm(
                              tamanho.id,
                              'custoTexto',
                              e.target.value,
                            )
                          }
                          placeholder="—"
                        />
                      </label>
                      <label className="fld">
                        <span>Preço</span>
                        <input
                          inputMode="decimal"
                          value={tamanho.precoTexto}
                          onChange={(e) =>
                            atualizarTamanhoForm(
                              tamanho.id,
                              'precoTexto',
                              e.target.value,
                            )
                          }
                          placeholder="0,00"
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-excluir"
                        disabled={formTamanhos.length <= 1}
                        aria-label="Remover tamanho"
                        onClick={() => removerTamanhoForm(tamanho.id)}
                      >
                        Remover
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {confirmarGratis ? (
              <div className="modal-aviso-gratis" role="status">
                <p>
                  Há tamanho com preço R$ 0,00. Este produto é <strong>grátis</strong>{' '}
                  mesmo?
                </p>
                <div className="modal-aviso-gratis-acoes">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setConfirmarGratis(false)}
                  >
                    Revisar preço
                  </button>
                  <button type="submit" className="btn btn-pri">
                    Sim, é grátis
                  </button>
                </div>
              </div>
            ) : null}

            {erroProduto ? (
              <p className="modal-erro" role="alert">
                {erroProduto}
              </p>
            ) : null}

            <footer className="modal-acoes">
              <button type="button" className="btn" onClick={fecharModalProduto}>
                Cancelar
              </button>
              {!confirmarGratis ? (
                <button
                  type="submit"
                  className="btn btn-pri"
                  disabled={salvandoProduto}
                >
                  {salvandoProduto
                    ? 'Salvando…'
                    : modalProduto.modo === 'editar'
                      ? 'Salvar'
                      : modalProduto.tipo === 'combo'
                        ? 'Criar combo'
                        : 'Criar item'}
                </button>
              ) : null}
            </footer>
          </form>
        </div>
      ) : null}

      {/* * Modal: criar / editar grupo de extras */}
      {modalGrupo ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharModalGrupo()
          }}
        >
          <form
            className="modal-painel modal-painel-largo"
            onSubmit={salvarGrupo}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-grupo-titulo"
          >
            <header className="modal-cab">
              <h2 id="modal-grupo-titulo">
                {modalGrupo.modo === 'criar' ? 'Novo grupo' : 'Editar grupo'}{' '}
                de{' '}
                {modalGrupo.tipo === 'complementos'
                  ? 'complementos'
                  : 'adicionais'}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={fecharModalGrupo}
                aria-label="Fechar"
              >
                Fechar
              </button>
            </header>

            <label className="fld">
              <span>Nome</span>
              <input
                ref={inputGrupoRef}
                value={formGrupoNome}
                onChange={(e) => {
                  setFormGrupoNome(e.target.value)
                  if (erroGrupo) setErroGrupo('')
                }}
                placeholder={
                  modalGrupo.tipo === 'complementos'
                    ? 'Ex: Molhos'
                    : 'Ex: Recheios'
                }
                maxLength={60}
                disabled={salvandoGrupo}
              />
            </label>

            <div className="limites-linha">
              <label className="fld">
                <span>Mín. escolhas</span>
                <input
                  inputMode="numeric"
                  value={formGrupoMin}
                  onChange={(e) => {
                    setFormGrupoMin(e.target.value)
                    if (erroGrupo) setErroGrupo('')
                  }}
                  disabled={salvandoGrupo}
                />
              </label>
              <label className="fld">
                <span>Máx. escolhas</span>
                <input
                  inputMode="numeric"
                  value={formGrupoMax}
                  onChange={(e) => {
                    setFormGrupoMax(e.target.value)
                    if (erroGrupo) setErroGrupo('')
                  }}
                  disabled={salvandoGrupo}
                />
              </label>
            </div>

            <fieldset className="fld-check-grupo">
              <legend>Categorias vinculadas</legend>
              {categorias.length === 0 ? (
                <p className="modal-hint">Nenhuma categoria cadastrada.</p>
              ) : (
                <div className="check-lista">
                  {categorias.map((cat) => {
                    const marcado = formGrupoCategorias.includes(cat.id)
                    return (
                      <label key={cat.id} className="check-item">
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() =>
                            setFormGrupoCategorias((atual) =>
                              marcado
                                ? atual.filter((id) => id !== cat.id)
                                : [...atual, cat.id],
                            )
                          }
                        />
                        <span>{cat.nome}</span>
                      </label>
                    )
                  })}
                </div>
              )}
            </fieldset>

            <fieldset className="fld-check-grupo">
              <legend>Exclusões de produto</legend>
              {produtosParaExclusao.length === 0 ? (
                <p className="modal-hint">Nenhum produto cadastrado.</p>
              ) : (
                <div className="check-lista">
                  {produtosParaExclusao
                    .filter(
                      (p) =>
                        formGrupoCategorias.length === 0 ||
                        formGrupoCategorias.includes(p.categoriaId),
                    )
                    .map((p) => {
                      const marcado = formGrupoExclusoes.includes(p.id)
                      return (
                        <label key={p.id} className="check-item">
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() =>
                              setFormGrupoExclusoes((atual) =>
                                marcado
                                  ? atual.filter((id) => id !== p.id)
                                  : [...atual, p.id],
                              )
                            }
                          />
                          <span>{p.nome}</span>
                        </label>
                      )
                    })}
                </div>
              )}
            </fieldset>

            {erroGrupo ? (
              <p className="modal-erro" role="alert">
                {erroGrupo}
              </p>
            ) : null}

            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={fecharModalGrupo}
                disabled={salvandoGrupo}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-pri"
                disabled={salvandoGrupo}
              >
                {salvandoGrupo
                  ? 'Salvando…'
                  : modalGrupo.modo === 'criar'
                    ? 'Criar grupo'
                    : 'Salvar grupo'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {/* * Modal: criar / editar item de adicional ou complemento */}
      {modalExtra ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharModalExtra()
          }}
        >
          <form
            className="modal-painel modal-painel-largo"
            onSubmit={salvarExtra}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-extra-titulo"
          >
            <header className="modal-cab">
              <h2 id="modal-extra-titulo">
                {modalExtra.modo === 'criar' ? 'Novo' : 'Editar'}{' '}
                {modalExtra.tipo === 'complementos'
                  ? 'complemento'
                  : 'adicional'}
              </h2>
              <button
                type="button"
                className="btn"
                onClick={fecharModalExtra}
                aria-label="Fechar"
              >
                Fechar
              </button>
            </header>

            <div className="foto-produto-campo">
              <button
                type="button"
                className="foto-produto-preview"
                onClick={() => setPainelFotosPara('extra')}
                disabled={salvandoExtra}
                aria-label={
                  formExtraFotoUrl
                    ? 'Trocar foto do item'
                    : 'Adicionar foto do item'
                }
              >
                {formExtraFotoUrl ? (
                  <img src={formExtraFotoUrl} alt="" />
                ) : (
                  <span className="foto-produto-placeholder" aria-hidden="true">
                    +
                  </span>
                )}
              </button>
              <div className="foto-produto-acoes">
                <span className="foto-produto-label">
                  Foto do{' '}
                  {modalExtra.tipo === 'complementos'
                    ? 'complemento'
                    : 'adicional'}
                </span>
                <span className="foto-produto-hint">
                  Quadrada {FOTO_PRODUTO.ladoPx}×{FOTO_PRODUTO.ladoPx} px (1:1),
                  WebP até 500 KB. Mesma galeria dos produtos.
                </span>
                <div className="foto-produto-botoes">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setPainelFotosPara('extra')}
                    disabled={salvandoExtra}
                  >
                    {formExtraFotoUrl ? 'Trocar foto' : 'Adicionar imagem'}
                  </button>
                  {formExtraFotoUrl ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={removerFotoExtra}
                      disabled={salvandoExtra}
                    >
                      Remover
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <label className="fld">
              <span>Nome</span>
              <input
                ref={inputExtraRef}
                value={formExtraNome}
                onChange={(e) => {
                  setFormExtraNome(e.target.value)
                  if (erroExtra) setErroExtra('')
                  if (confirmarGratisExtra) setConfirmarGratisExtra(false)
                }}
                placeholder={
                  modalExtra.tipo === 'complementos'
                    ? 'Ex: Ketchup'
                    : 'Ex: Catupiry'
                }
                maxLength={80}
                disabled={salvandoExtra}
              />
            </label>

            <label className="fld">
              <span>Descrição</span>
              <textarea
                value={formExtraDescricao}
                onChange={(e) => setFormExtraDescricao(e.target.value)}
                placeholder="Observação opcional…"
                rows={3}
                maxLength={240}
                disabled={salvandoExtra}
              />
            </label>

            <div className="limites-linha">
              <label className="fld">
                <span>Mín. escolhas</span>
                <input
                  inputMode="numeric"
                  value={formExtraMin}
                  onChange={(e) => {
                    setFormExtraMin(e.target.value)
                    if (erroExtra) setErroExtra('')
                  }}
                  disabled={salvandoExtra}
                />
              </label>
              <label className="fld">
                <span>Máx. escolhas</span>
                <input
                  inputMode="numeric"
                  value={formExtraMax}
                  onChange={(e) => {
                    setFormExtraMax(e.target.value)
                    if (erroExtra) setErroExtra('')
                  }}
                  disabled={salvandoExtra}
                />
              </label>
            </div>

            <div className="tamanhos-bloco">
              <div className="tamanhos-cab">
                <h3>Tamanhos, códigos e preços</h3>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setFormExtraTamanhos((atual) => [
                      ...atual,
                      tamanhoFormVazio('', '0,00'),
                    ])
                    setConfirmarGratisExtra(false)
                  }}
                >
                  + Adicionar tamanho
                </button>
              </div>
              <ul className="tamanhos-lista">
                {formExtraTamanhos.map((tamanho, index) => (
                  <li key={tamanho.id} className="tamanho-linha tamanho-linha-extra">
                    <label className="fld">
                      <span>
                        Nome{' '}
                        {formExtraTamanhos.length === 1 ? '(opcional)' : ''}
                      </span>
                      <input
                        value={tamanho.nome}
                        onChange={(e) =>
                          atualizarTamanhoExtraForm(
                            tamanho.id,
                            'nome',
                            e.target.value,
                          )
                        }
                        placeholder={
                          formExtraTamanhos.length === 1
                            ? 'Único'
                            : index === 0
                              ? 'P'
                              : index === 1
                                ? 'M'
                                : 'G'
                        }
                      />
                    </label>
                    <label className="fld">
                      <span>Código (opcional)</span>
                      <input
                        value={tamanho.codigo}
                        onChange={(e) => {
                          atualizarTamanhoExtraForm(
                            tamanho.id,
                            'codigo',
                            e.target.value.toUpperCase(),
                          )
                          if (erroExtra) setErroExtra('')
                        }}
                        placeholder={
                          formExtraTamanhos.length === 1
                            ? 'auto'
                            : `A${index + 1}`
                        }
                        maxLength={32}
                        disabled={salvandoExtra}
                      />
                    </label>
                    <label className="fld">
                      <span>Custo médio (opcional)</span>
                      <input
                        inputMode="decimal"
                        value={tamanho.custoTexto}
                        onChange={(e) =>
                          atualizarTamanhoExtraForm(
                            tamanho.id,
                            'custoTexto',
                            e.target.value,
                          )
                        }
                        placeholder="—"
                      />
                    </label>
                    <label className="fld">
                      <span>Preço</span>
                      <input
                        inputMode="decimal"
                        value={tamanho.precoTexto}
                        onChange={(e) =>
                          atualizarTamanhoExtraForm(
                            tamanho.id,
                            'precoTexto',
                            e.target.value,
                          )
                        }
                        placeholder="0,00"
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-excluir"
                      disabled={formExtraTamanhos.length <= 1}
                      aria-label="Remover tamanho"
                      onClick={() => {
                        setFormExtraTamanhos((atual) =>
                          atual.length <= 1
                            ? atual
                            : atual.filter((t) => t.id !== tamanho.id),
                        )
                        setConfirmarGratisExtra(false)
                      }}
                    >
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {confirmarGratisExtra ? (
              <div className="modal-aviso-gratis" role="status">
                <p>
                  Há tamanho com preço R$ 0,00. Este item é{' '}
                  <strong>grátis</strong> mesmo?
                </p>
                <div className="modal-aviso-gratis-acoes">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setConfirmarGratisExtra(false)}
                  >
                    Revisar preço
                  </button>
                  <button type="submit" className="btn btn-pri">
                    Sim, é grátis
                  </button>
                </div>
              </div>
            ) : null}

            {erroExtra ? (
              <p className="modal-erro" role="alert">
                {erroExtra}
              </p>
            ) : null}

            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={fecharModalExtra}
                disabled={salvandoExtra}
              >
                Cancelar
              </button>
              {!confirmarGratisExtra ? (
                <button
                  type="submit"
                  className="btn btn-pri"
                  disabled={salvandoExtra}
                >
                  {salvandoExtra
                    ? 'Salvando…'
                    : modalExtra.modo === 'criar'
                      ? `Criar ${modalExtra.tipo === 'complementos' ? 'complemento' : 'adicional'}`
                      : 'Salvar'}
                </button>
              ) : null}
            </footer>
          </form>
        </div>
      ) : null}

      {/* * Painel: galeria de fotos (produto ou extra) */}
      {painelFotosPara ? (
        <PainelFotosProduto
          selecionada={
            painelFotosPara === 'extra'
              ? formExtraFotoImageUrl
              : formFotoImageUrl
          }
          onEscolher={escolherFotoDoPainel}
          onFechar={() => setPainelFotosPara(null)}
        />
      ) : null}

      {/* * Modal: confirmação genérica (excluir etc.) */}
      {modalConfirmacao ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalConfirmacao(null)
          }}
        >
          <div
            className="modal-painel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-confirm-titulo"
          >
            <header className="modal-cab">
              <h2 id="modal-confirm-titulo">{modalConfirmacao.titulo}</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setModalConfirmacao(null)}
                aria-label="Fechar"
              >
                Fechar
              </button>
            </header>
            <p className="modal-confirm-msg">{modalConfirmacao.mensagem}</p>
            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={() => setModalConfirmacao(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-pri btn-perigo"
                onClick={modalConfirmacao.onConfirmar}
              >
                {modalConfirmacao.confirmarLabel ?? 'Confirmar'}
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  )
}
