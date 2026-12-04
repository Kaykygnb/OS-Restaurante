/**
 * Catálogo (projeto-v1) — categorias, produtos e extras via API Gerently.
 * Tipos/helpers/chips: `./cardapio/*`
 */
import { useEffect, useRef, useState } from 'react'
import {
  atualizarCategoria,
  criarCategoria,
  listarCategorias,
  removerCategoria,
} from '../api/cardapio/categorias'
import {
  atualizarProduto,
  atualizarTamanhoProduto,
  criarProduto,
  criarTamanhoProduto,
  listarProdutos,
  removerProduto,
  removerTamanhoProduto,
} from '../api/cardapio/produtos'
import {
  atualizarGrupoExtra,
  criarGrupoExtra,
  listarGruposExtras,
  removerGrupoExtra,
} from '../api/cardapio/grupos-extras'
import {
  atualizarExtra,
  atualizarTamanhoExtra,
  criarExtra,
  criarTamanhoExtra,
  removerExtra,
  removerTamanhoExtra,
} from '../api/cardapio/extras'
import { urlFotoProduto } from '../api/cardapio/imagens'
import { API_BASE } from '../api/config'
import { buscarFiscal } from '../api/fiscal'
import ModalCategoria from './cardapio/componentes/ModalCategoria'
import ModalExtraView from './cardapio/componentes/ModalExtra'
import ModalGrupoExtra from './cardapio/componentes/ModalGrupoExtra'
import ModalProdutoView from './cardapio/componentes/ModalProduto'
import { limparTamanhosPadrao } from './cardapio/componentes/TamanhosPadraoEditor'
import { opcoesComboDeItens } from './cardapio/componentes/ComboComposicaoForm'
import {
  fiscalBodyDeForm,
  fiscalFormDeItem,
  fiscalFormVazio,
  type PadroesFiscaisLoja,
} from './cardapio/componentes/FiscalProdutoForm'
import {
  categoriaDaApi,
  extraDaApi,
  grupoDaApi,
  produtoDaApi,
  tamanhoExtraDaApi,
  tipoApiDoAba,
} from './cardapio/mappers'
import ModalConfirmacaoView from './cardapio/componentes/ModalConfirmacao'
import ModalExcluirCategoria from './cardapio/componentes/ModalExcluirCategoria'
import ModalExcluirGrupo from './cardapio/componentes/ModalExcluirGrupo'
import {
  centavosParaTexto,
  idTamanhoDaApi,
  mensagemErroApi,
  parseEscolhas,
  parsePreco,
  reordenar,
  tamanhoFormVazio,
  tamanhoParaForm,
} from './cardapio/preco'
import ListaCategorias from './cardapio/componentes/ListaCategorias'
import ListaGruposExtras from './cardapio/componentes/ListaGruposExtras'
import PainelFotosProduto from './cardapio/componentes/PainelFotosProduto'
import type {
  Aba,
  Adicional,
  Categoria,
  ComboComposicaoItem,
  DragAlvo,
  FiscalProdutoForm,
  GrupoExtras,
  Item,
  ItemTipo,
  ModalConfirmacao,
  ModalExtra,
  ModalGrupo,
  ModalProduto,
  ModoProduto,
  Tamanho,
  TamanhoForm,
  VistaItens,
} from './cardapio/tipos'
import './Cardapio.css'

const VISTA_STORAGE_KEY = 'cardapio-vista-itens'

export type CatalogoCaps = {
  criar?: boolean
  editar?: boolean
  excluir?: boolean
}

type CardapioProps = {
  caps?: CatalogoCaps
}

export default function Cardapio({ caps }: CardapioProps) {
  const podeCriar = caps?.criar !== false
  const podeEditar = caps?.editar !== false
  const podeExcluir = caps?.excluir !== false
  const somenteLeitura = !podeCriar && !podeEditar && !podeExcluir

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
  const [tamanhosPadraoCategoria, setTamanhosPadraoCategoria] = useState<
    string[]
  >([])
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
  /** Composição do combo (tamanhos de itens + qtd). */
  const [formComposicao, setFormComposicao] = useState<ComboComposicaoItem[]>(
    [],
  )
  const [formFiscalProduto, setFormFiscalProduto] = useState<FiscalProdutoForm>(
    fiscalFormVazio,
  )
  const [fiscalProdutoAberto, setFiscalProdutoAberto] = useState(false)
  const [padroesFiscaisLoja, setPadroesFiscaisLoja] =
    useState<PadroesFiscaisLoja | null>(null)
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
  const [formGrupoTamanhosPadrao, setFormGrupoTamanhosPadrao] = useState<
    string[]
  >([])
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
  /** Modal específico: excluir categoria (mover / pausar / excluir tudo). */
  const [excluirCategoriaId, setExcluirCategoriaId] = useState<string | null>(
    null,
  )
  const [salvandoExcluirCategoria, setSalvandoExcluirCategoria] = useState(false)
  const [erroExcluirCategoria, setErroExcluirCategoria] = useState('')
  /** Modal: excluir grupo de adicional/complemento (mover / pausar / excluir tudo). */
  const [excluirGrupoId, setExcluirGrupoId] = useState<string | null>(null)
  const [salvandoExcluirGrupo, setSalvandoExcluirGrupo] = useState(false)
  const [erroExcluirGrupo, setErroExcluirGrupo] = useState('')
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

  /** Busca categorias + produtos e monta a árvore da UI. */
  async function carregarCategorias() {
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

  useEffect(() => {
    void (async () => {
      try {
        const f = await buscarFiscal()
        setPadroesFiscaisLoja({
          ncmPadrao: f.ncmPadrao,
          cfopPadrao: f.cfopPadrao,
          csosnPadrao: f.csosnPadrao,
          origemPadrao: f.origemPadrao,
          unidadePadrao: f.unidadePadrao,
          pisCofinsCstPadrao: f.pisCofinsCstPadrao,
        })
      } catch {
        /* defaults só nos placeholders */
      }
    })()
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
      !excluirCategoriaId &&
      !excluirGrupoId &&
      !painelFotosPara
    ) {
      return
    }

    if (
      modalConfirmacao ||
      excluirCategoriaId ||
      excluirGrupoId ||
      painelFotosPara
    ) {
      // overlays por cima — não rouba foco do formulário de baixo
    } else if (modalExtra) inputExtraRef.current?.focus()
    else if (modalGrupo) inputGrupoRef.current?.focus()
    else if (modalCategoriaAberto) inputCategoriaRef.current?.focus()
    else if (modalProduto) inputProdutoRef.current?.focus()

    function fecharPorEsc(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (modalConfirmacao) setModalConfirmacao(null)
      else if (excluirCategoriaId && !salvandoExcluirCategoria) {
        setExcluirCategoriaId(null)
        setErroExcluirCategoria('')
      } else if (excluirGrupoId && !salvandoExcluirGrupo) {
        setExcluirGrupoId(null)
        setErroExcluirGrupo('')
      } else if (painelFotosPara) setPainelFotosPara(null)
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
    excluirCategoriaId,
    salvandoExcluirCategoria,
    excluirGrupoId,
    salvandoExcluirGrupo,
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
    setTamanhosPadraoCategoria([])
    setErroCategoria('')
    setModalCategoriaAberto(true)
  }

  /** Abre o modal em modo editar, pré-preenchendo nome e tamanhos padrão. */
  function abrirModalCategoriaEditar(categoria: Categoria) {
    setCategoriaEditandoId(categoria.id)
    setNomeCategoriaNova(categoria.nome)
    setTamanhosPadraoCategoria([...categoria.tamanhosPadrao])
    setErroCategoria('')
    setMenuItemAberto(null)
    setModalCategoriaAberto(true)
  }

  /** Fecha o modal e limpa campos/erros (não descarta a lista). */
  function fecharModalCategoria() {
    setModalCategoriaAberto(false)
    setCategoriaEditandoId(null)
    setNomeCategoriaNova('')
    setTamanhosPadraoCategoria([])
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

      const tamanhosPadrao = limparTamanhosPadrao(tamanhosPadraoCategoria)
      if (categoriaEditandoId) {
        const atualizada = await atualizarCategoria(categoriaEditandoId, {
          nome,
          tamanhosPadrao,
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
        const criada = await criarCategoria({ nome, tamanhosPadrao })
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

  /** Prefill de tamanhos a partir do modelo da categoria (só nomes). */
  function tamanhosIniciaisProduto(
    tipo: ItemTipo,
    categoriaId: string,
  ): ReturnType<typeof tamanhoFormVazio>[] {
    const cat = categorias.find((c) => c.id === categoriaId)
    const nomes = limparTamanhosPadrao(cat?.tamanhosPadrao ?? [])
    if (nomes.length > 0) {
      return nomes.map((n) => tamanhoFormVazio(n, '0,00'))
    }
    return [tamanhoFormVazio(tipo === 'combo' ? 'Único' : '', '0,00')]
  }

  function abrirModalProduto(tipo: ItemTipo, categoriaId: string) {
    setModalProduto({ tipo, categoriaId, modo: 'criar' })
    setFormNomeProduto('')
    setFormDescricaoProduto('')
    setFormModoProduto('preparo')
    setFormComposicao([])
    setFormFiscalProduto(fiscalFormVazio())
    setFiscalProdutoAberto(false)
    setFormTamanhos(tamanhosIniciaisProduto(tipo, categoriaId))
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
    setFormComposicao(item.composicao ? [...item.composicao] : [])
    setFormFiscalProduto(fiscalFormDeItem(item))
    setFiscalProdutoAberto(
      Boolean(
        item.ncm ||
          item.cest ||
          item.cfop ||
          item.csosn ||
          item.origem ||
          item.unidade ||
          item.pisCofinsCst,
      ),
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
    setFormComposicao([])
    setFormFiscalProduto(fiscalFormVazio())
    setFiscalProdutoAberto(false)
    setErroProduto('')
    setConfirmarGratis(false)
  }

  /** Combo só monta com itens da mesma categoria. */
  const itensDaCategoriaCombo = modalProduto
    ? (categorias.find((c) => c.id === modalProduto.categoriaId)?.itens ?? [])
    : []
  const opcoesCombo = opcoesComboDeItens(itensDaCategoriaCombo, {
    excluirProdutoId: modalProduto?.itemId,
  })

  function adicionarComposicaoCombo(tamanhoId: string) {
    const opcao = opcoesCombo.find((o) => o.tamanhoId === tamanhoId)
    if (!opcao) return
    setFormComposicao((atual) => {
      if (atual.some((c) => c.tamanhoId === tamanhoId)) return atual
      return [
        ...atual,
        {
          id: `tmp-${tamanhoId}-${Date.now()}`,
          tamanhoId: opcao.tamanhoId,
          itemProdutoId: opcao.itemProdutoId,
          quantidade: 1,
          nomeProduto: opcao.nomeProduto,
          nomeTamanho: opcao.nomeTamanho,
          precoCentavos: opcao.precoCentavos,
        },
      ]
    })
  }

  function alterarQtdComposicao(id: string, quantidade: number) {
    setFormComposicao((atual) =>
      atual.map((c) => (c.id === id ? { ...c, quantidade } : c)),
    )
  }

  function removerComposicao(id: string) {
    setFormComposicao((atual) => atual.filter((c) => c.id !== id))
  }

  /** Copia a soma sugerida para o 1º tamanho do combo (editável depois). */
  function usarSomaComoPrecoCombo(somaCentavos: number) {
    const texto = centavosParaTexto(somaCentavos)
    setFormTamanhos((atual) => {
      if (atual.length === 0) {
        return [tamanhoFormVazio('Único', texto)]
      }
      return atual.map((t, i) => (i === 0 ? { ...t, precoTexto: texto } : t))
    })
    if (confirmarGratis) setConfirmarGratis(false)
    if (erroProduto) setErroProduto('')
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
        ...fiscalBodyDeForm(formFiscalProduto),
        tamanhos: tamanhos.map((t) => ({
          nome: t.nome,
          precoCentavos: t.precoCentavos,
          ...(t.codigo ? { codigo: t.codigo } : {}),
          codigoBarras: t.codigoBarras,
          custoMedioCentavos: t.custoMedioCentavos,
        })),
        ...(modalProduto.tipo === 'combo'
          ? {
              composicao: formComposicao.map((c) => ({
                tamanhoId: c.tamanhoId,
                quantidade: c.quantidade,
              })),
            }
          : {}),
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
      // * Continua no modal em edição → aba ficha por tamanho (criar/vincular estoque)
      setFormTamanhos(
        novo.tamanhos.length > 0
          ? novo.tamanhos.map(tamanhoParaForm)
          : [tamanhoFormVazio()],
      )
      setModalProduto({
        tipo: modalProduto.tipo,
        categoriaId: modalProduto.categoriaId,
        modo: 'editar',
        itemId: novo.id,
        abaInicial: modalProduto.tipo === 'combo' ? 'dados' : 'ficha',
      })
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
        ...fiscalBodyDeForm(formFiscalProduto),
        ...(modalProduto.tipo === 'combo'
          ? {
              composicao: formComposicao.map((c) => ({
                tamanhoId: c.tamanhoId,
                quantidade: c.quantidade,
              })),
            }
          : {}),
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

    if (modalProduto.tipo === 'combo' && formComposicao.length === 0) {
      setErroProduto('Adicione ao menos 1 item na composição do combo.')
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
    const item = categorias
      .find((c) => c.id === categoriaId)
      ?.itens.find((i) => i.id === itemId)
    const tamanho = item?.tamanhos.find((t) => t.id === tamanhoId)
    if (!item || !tamanho) return

    // Pausando o único tamanho ativo → oferecer pausar o produto (não some a lista).
    const outrosAtivos = item.tamanhos.filter(
      (t) => t.id !== tamanhoId && !t.pausado,
    )
    if (!tamanho.pausado && outrosAtivos.length === 0) {
      setModalConfirmacao({
        titulo: 'Único tamanho ativo',
        mensagem: `“${item.nome}” só tem este tamanho ativo. Pausar o tamanho sozinho não é permitido — pausar o produto inteiro?`,
        confirmarLabel: 'Pausar produto',
        onConfirmar: () => {
          setModalConfirmacao(null)
          void alternarPausaItem(categoriaId, itemId)
        },
      })
      return
    }

    void (async () => {
      try {
        const atualizado = await atualizarTamanhoProduto(itemId, tamanhoId, {
          status: tamanho.pausado,
        })
        const pausado = !atualizado.status
        setErroListaCategorias('')
        setCategorias((atual) =>
          atual.map((cat) =>
            cat.id === categoriaId
              ? {
                  ...cat,
                  itens: cat.itens.map((it) =>
                    it.id === itemId
                      ? {
                          ...it,
                          tamanhos: it.tamanhos.map((t) =>
                            t.id === tamanhoId ? { ...t, pausado } : t,
                          ),
                        }
                      : it,
                  ),
                }
              : cat,
          ),
        )
      } catch (err) {
        setErroListaCategorias(
          mensagemErroApi(err, 'Não foi possível atualizar o tamanho.'),
        )
      }
    })()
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
   * Sem produtos → confirmação simples e exclui direto.
   * Com produtos → modal (mover / pausar / excluir tudo).
   */
  function excluirCategoria(id: string) {
    const cat = categorias.find((c) => c.id === id)
    if (!cat) return

    if (cat.itens.length === 0) {
      setModalConfirmacao({
        titulo: 'Excluir categoria',
        mensagem: `Excluir a categoria "${cat.nome}"? Ela está vazia. O nome fica livre para criar outra depois.`,
        confirmarLabel: 'Excluir',
        onConfirmar: () => {
          void (async () => {
            try {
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
      return
    }

    setErroExcluirCategoria('')
    setExcluirCategoriaId(id)
  }

  function fecharModalExcluirCategoria() {
    if (salvandoExcluirCategoria) return
    setExcluirCategoriaId(null)
    setErroExcluirCategoria('')
  }

  async function confirmarExcluirCategoria(opcoes?: {
    moverParaId?: string
  }) {
    if (!excluirCategoriaId) return
    const id = excluirCategoriaId
    setSalvandoExcluirCategoria(true)
    setErroExcluirCategoria('')
    try {
      await removerCategoria(
        id,
        opcoes?.moverParaId != null
          ? { moverParaId: opcoes.moverParaId }
          : undefined,
      )
      setExcluirCategoriaId(null)
      setCategoriaAberta((aberta) => (aberta === id ? null : aberta))
      await carregarCategorias()
    } catch (err) {
      setErroExcluirCategoria(
        mensagemErroApi(err, 'Não foi possível excluir a categoria.'),
      )
    } finally {
      setSalvandoExcluirCategoria(false)
    }
  }

  async function pausarEmVezDeExcluir() {
    if (!excluirCategoriaId) return
    const id = excluirCategoriaId
    const cat = categorias.find((c) => c.id === id)
    if (!cat || cat.pausado) {
      fecharModalExcluirCategoria()
      return
    }
    setSalvandoExcluirCategoria(true)
    setErroExcluirCategoria('')
    try {
      const atualizada = await atualizarCategoria(id, { status: false })
      setCategorias((atual) =>
        atual.map((c) =>
          c.id === id ? categoriaDaApi(atualizada, c.itens) : c,
        ),
      )
      setExcluirCategoriaId(null)
    } catch (err) {
      setErroExcluirCategoria(
        mensagemErroApi(err, 'Não foi possível pausar a categoria.'),
      )
    } finally {
      setSalvandoExcluirCategoria(false)
    }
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
    setFormGrupoTamanhosPadrao([])
    setFormGrupoCategorias(categorias[0] ? [categorias[0].id] : [])
    setFormGrupoExclusoes([])
    setErroGrupo('')
  }

  function abrirModalGrupoEditar(grupo: GrupoExtras) {
    if (!abaExtras) return
    const catsVivas = new Set(categorias.map((c) => c.id))
    setModalGrupo({ tipo: abaExtras, modo: 'editar', grupoId: grupo.id })
    setFormGrupoNome(grupo.nome)
    setFormGrupoMin(String(grupo.minEscolhas))
    setFormGrupoMax(String(grupo.maxEscolhas))
    setFormGrupoTamanhosPadrao([...grupo.tamanhosPadrao])
    // Ignora vínculos órfãos de categorias já excluídas.
    setFormGrupoCategorias(
      grupo.categoriaIds.filter((id) => catsVivas.has(id)),
    )
    setFormGrupoExclusoes(
      grupo.exclusoesProdutoIds.filter((id) =>
        categorias.some((c) => c.itens.some((i) => i.id === id)),
      ),
    )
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
        const tamanhosPadrao = limparTamanhosPadrao(formGrupoTamanhosPadrao)
        if (modalGrupo.modo === 'criar') {
          const criado = await criarGrupoExtra({
            nome,
            tipo: tipoApiDoAba(modalGrupo.tipo),
            categoriaIds: formGrupoCategorias,
            exclusoesProdutoIds: formGrupoExclusoes,
            minEscolhas,
            maxEscolhas,
            tamanhosPadrao,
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
            tamanhosPadrao,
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
    const grupos =
      abaExtras === 'complementos' ? gruposComplementos : gruposAdicionais
    const grupo = grupos.find((g) => g.id === grupoId)
    const nomes = limparTamanhosPadrao(grupo?.tamanhosPadrao ?? [])
    setModalExtra({ tipo: abaExtras, modo: 'criar', grupoId })
    setFormExtraNome('')
    setFormExtraDescricao('')
    setFormExtraMin('0')
    setFormExtraMax('1')
    limparFotoExtraForm()
    setFormExtraTamanhos(
      nomes.length > 0
        ? nomes.map((n) => tamanhoFormVazio(n, '0,00'))
        : [tamanhoFormVazio()],
    )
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
    const item = gruposExtras
      .find((g) => g.id === grupoId)
      ?.itens.find((a) => a.id === itemId)
    const tamanho = item?.tamanhos.find((t) => t.id === tamanhoId)
    if (!item || !tamanho) return

    const outrosAtivos = item.tamanhos.filter(
      (t) => t.id !== tamanhoId && !t.pausado,
    )
    if (!tamanho.pausado && outrosAtivos.length === 0) {
      setModalConfirmacao({
        titulo: 'Único tamanho ativo',
        mensagem: `“${item.nome}” só tem este tamanho ativo. Pausar o item inteiro?`,
        confirmarLabel: 'Pausar item',
        onConfirmar: () => {
          setModalConfirmacao(null)
          void alternarPausaItemExtra(grupoId, itemId)
        },
      })
      return
    }

    void (async () => {
      try {
        const atualizado = await atualizarTamanhoExtra(itemId, tamanhoId, {
          status: tamanho.pausado,
        })
        const ui = tamanhoExtraDaApi(atualizado)
        setErroListaExtras('')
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

  /**
   * Sem itens → confirmação simples e exclui direto.
   * Com itens → modal (mover / pausar / excluir tudo).
   */
  function excluirGrupo(id: string) {
    const grupo = gruposExtras.find((g) => g.id === id)
    if (!grupo) return

    if (grupo.itens.length === 0) {
      setModalConfirmacao({
        titulo: 'Excluir grupo',
        mensagem: `Excluir o grupo "${grupo.nome}"? Ele está vazio.`,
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
      return
    }

    setErroExcluirGrupo('')
    setExcluirGrupoId(id)
  }

  function fecharModalExcluirGrupo() {
    if (salvandoExcluirGrupo) return
    setExcluirGrupoId(null)
    setErroExcluirGrupo('')
  }

  async function confirmarExcluirGrupo(opcoes?: { moverParaId?: string }) {
    if (!excluirGrupoId) return
    const id = excluirGrupoId
    setSalvandoExcluirGrupo(true)
    setErroExcluirGrupo('')
    try {
      await removerGrupoExtra(
        id,
        opcoes?.moverParaId != null
          ? { moverParaId: opcoes.moverParaId }
          : undefined,
      )
      setExcluirGrupoId(null)
      setGrupoAberto((aberto) => (aberto === id ? null : aberto))
      await carregarGruposExtras()
    } catch (err) {
      setErroExcluirGrupo(
        mensagemErroApi(err, 'Não foi possível excluir o grupo.'),
      )
    } finally {
      setSalvandoExcluirGrupo(false)
    }
  }

  async function pausarEmVezDeExcluirGrupo() {
    if (!excluirGrupoId) return
    const id = excluirGrupoId
    const grupo = gruposExtras.find((g) => g.id === id)
    if (!grupo || grupo.pausado) {
      fecharModalExcluirGrupo()
      return
    }
    setSalvandoExcluirGrupo(true)
    setErroExcluirGrupo('')
    try {
      const atualizado = await atualizarGrupoExtra(id, { status: false })
      const ui = grupoDaApi(atualizado)
      atualizarGruposExtras((atual) =>
        atual.map((g) => (g.id === id ? ui : g)),
      )
      setExcluirGrupoId(null)
    } catch (err) {
      setErroExcluirGrupo(
        mensagemErroApi(err, 'Não foi possível pausar o grupo.'),
      )
    } finally {
      setSalvandoExcluirGrupo(false)
    }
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
  // * DRAG & DROP — categoria persiste ordem; item só reordena na UI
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
        void carregarCategorias()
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

  const totalProdutos = categorias.reduce((acc, c) => acc + c.itens.length, 0)

  return (
    <div className="cardapio-page">
      <div className="cardapio-container">
      {/* * Header + CTA principal conforme a aba ativa */}
      <header className="cardapio-topo">
        <div>
          <h1>Catálogo</h1>
          <p>
            Organize categorias, produtos e preços. Arraste pela alça à esquerda para reordenar; clique em um tamanho para pausar.
          </p>
        </div>
        <div className="cardapio-acoes">
          {somenteLeitura ? (
            <span className="aba-contagem">Somente leitura</span>
          ) : aba === 'produtos' ? (
            podeCriar ? (
              <button
                type="button"
                className="btn btn-pri"
                onClick={abrirModalCategoria}
              >
                Nova categoria
              </button>
            ) : null
          ) : podeCriar ? (
            <button
              type="button"
              className="btn btn-pri"
              onClick={abrirModalGrupoCriar}
            >
              Novo grupo
            </button>
          ) : null}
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
            {!carregandoCategorias ? (
              <span className="aba-contagem">{totalProdutos}</span>
            ) : null}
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
            {!carregandoExtras ? (
              <span className="aba-contagem">{gruposAdicionais.length}</span>
            ) : null}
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
            {!carregandoExtras ? (
              <span className="aba-contagem">{gruposComplementos.length}</span>
            ) : null}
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

      {abaExtras ? (
        <ListaGruposExtras
          abaExtras={abaExtras}
          carregando={carregandoExtras}
          erro={erroListaExtras}
          grupos={gruposExtras}
          rotuloExtras={rotuloExtras}
          rotuloExtra={rotuloExtra}
          grupoAberto={grupoAberto}
          onToggleGrupoAberto={(grupoId) =>
            setGrupoAberto((id) => (id === grupoId ? null : grupoId))
          }
          vistaItens={vistaItens}
          menuItemAberto={menuItemAberto}
          onMenuItemAberto={setMenuItemAberto}
          menuRef={menuRef}
          nomeCategoria={nomeCategoria}
          buscarNomeProduto={buscarNomeProduto}
          onRecarregar={() => void carregarGruposExtras()}
          onAbrirModalGrupoCriar={abrirModalGrupoCriar}
          onAbrirModalExtraCriar={abrirModalExtraCriar}
          onAlternarPausaGrupo={alternarPausaGrupo}
          onAbrirModalGrupoEditar={abrirModalGrupoEditar}
          onExcluirGrupo={excluirGrupo}
          onAlternarPausaTamanhoExtra={alternarPausaTamanhoExtra}
          onAlternarPausaItemExtra={alternarPausaItemExtra}
          onAbrirModalExtraEditar={abrirModalExtraEditar}
          onExcluirItemExtra={excluirItemExtra}
        />
      ) : (
        <ListaCategorias
          carregando={carregandoCategorias}
          erro={erroListaCategorias}
          apiBase={API_BASE}
          categorias={categorias}
          categoriaAberta={categoriaAberta}
          onToggleCategoriaAberta={(categoriaId) =>
            setCategoriaAberta((id) => (id === categoriaId ? null : categoriaId))
          }
          arrastando={arrastando}
          vistaItens={vistaItens}
          menuItemAberto={menuItemAberto}
          onMenuItemAberto={setMenuItemAberto}
          menuRef={menuRef}
          onRecarregar={() => void carregarCategorias()}
          onAbrirModalCategoria={abrirModalCategoria}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDropCategoria={onDropCategoria}
          onDropItem={onDropItem}
          onAbrirModalProduto={abrirModalProduto}
          onAlternarPausaCategoria={alternarPausaCategoria}
          onAbrirModalCategoriaEditar={abrirModalCategoriaEditar}
          onExcluirCategoria={excluirCategoria}
          onAlternarPausaTamanhoItem={alternarPausaTamanhoItem}
          onAlternarPausaItem={alternarPausaItem}
          onAbrirModalProdutoEditar={abrirModalProdutoEditar}
          onExcluirItem={excluirItem}
        />
      )}

      {modalCategoriaAberto ? (
        <ModalCategoria
          editandoId={categoriaEditandoId}
          nome={nomeCategoriaNova}
          tamanhosPadrao={tamanhosPadraoCategoria}
          erro={erroCategoria}
          salvando={salvandoCategoria}
          submitDesabilitado={Boolean(
            buscarCategoriaComMesmoNome(nomeCategoriaNova),
          )}
          inputRef={inputCategoriaRef}
          onFechar={fecharModalCategoria}
          onSubmit={salvarCategoria}
          onNomeChange={(valor) => {
            setNomeCategoriaNova(valor)
            const conflito = buscarCategoriaComMesmoNome(valor)
            setErroCategoria(
              conflito ? mensagemNomeCategoriaDuplicado(conflito) : '',
            )
          }}
          onTamanhosPadraoChange={setTamanhosPadraoCategoria}
        />
      ) : null}

      {modalProduto ? (
        <ModalProdutoView
          modal={modalProduto}
          nome={formNomeProduto}
          descricao={formDescricaoProduto}
          modo={formModoProduto}
          tamanhos={formTamanhos}
          fotoUrl={formFotoUrl}
          composicao={formComposicao}
          opcoesCombo={opcoesCombo}
          fiscal={formFiscalProduto}
          fiscalAberto={fiscalProdutoAberto}
          padroesFiscais={padroesFiscaisLoja}
          erro={erroProduto}
          salvando={salvandoProduto}
          confirmarGratis={confirmarGratis}
          inputRef={inputProdutoRef}
          onFechar={fecharModalProduto}
          onSubmit={salvarProduto}
          onNomeChange={(valor) => {
            setFormNomeProduto(valor)
            if (erroProduto) setErroProduto('')
            if (confirmarGratis) setConfirmarGratis(false)
          }}
          onDescricaoChange={setFormDescricaoProduto}
          onModoChange={setFormModoProduto}
          onAbrirGaleria={() => setPainelFotosPara('produto')}
          onRemoverFoto={removerFotoProduto}
          onConfirmarGratisDismiss={() => setConfirmarGratis(false)}
          onTamanhoChange={(id, campo, valor) => {
            atualizarTamanhoForm(id, campo, valor)
            if (campo === 'codigo' && erroProduto) setErroProduto('')
          }}
          onAdicionarTamanho={adicionarTamanhoForm}
          onRemoverTamanho={removerTamanhoForm}
          onAdicionarComposicao={adicionarComposicaoCombo}
          onQuantidadeComposicao={alterarQtdComposicao}
          onRemoverComposicao={removerComposicao}
          onUsarSomaComoPreco={usarSomaComoPrecoCombo}
          onFiscalChange={(campo, valor) =>
            setFormFiscalProduto((f) => ({ ...f, [campo]: valor }))
          }
          onFiscalToggle={() => setFiscalProdutoAberto((v) => !v)}
        />
      ) : null}

      {modalGrupo ? (
        <ModalGrupoExtra
          modal={modalGrupo}
          nome={formGrupoNome}
          min={formGrupoMin}
          max={formGrupoMax}
          tamanhosPadrao={formGrupoTamanhosPadrao}
          categoriasSelecionadas={formGrupoCategorias}
          exclusoesSelecionadas={formGrupoExclusoes}
          categorias={categorias}
          produtosParaExclusao={produtosParaExclusao}
          erro={erroGrupo}
          salvando={salvandoGrupo}
          inputRef={inputGrupoRef}
          onFechar={fecharModalGrupo}
          onSubmit={salvarGrupo}
          onNomeChange={(valor) => {
            setFormGrupoNome(valor)
            if (erroGrupo) setErroGrupo('')
          }}
          onMinChange={(valor) => {
            setFormGrupoMin(valor)
            if (erroGrupo) setErroGrupo('')
          }}
          onMaxChange={(valor) => {
            setFormGrupoMax(valor)
            if (erroGrupo) setErroGrupo('')
          }}
          onTamanhosPadraoChange={setFormGrupoTamanhosPadrao}
          onToggleCategoria={(categoriaId) => {
            setFormGrupoCategorias((atual) => {
              const marcado = atual.includes(categoriaId)
              return marcado
                ? atual.filter((id) => id !== categoriaId)
                : [...atual, categoriaId]
            })
          }}
          onToggleExclusao={(produtoId) => {
            setFormGrupoExclusoes((atual) => {
              const marcado = atual.includes(produtoId)
              return marcado
                ? atual.filter((id) => id !== produtoId)
                : [...atual, produtoId]
            })
          }}
        />
      ) : null}

      {modalExtra ? (
        <ModalExtraView
          modal={modalExtra}
          nome={formExtraNome}
          descricao={formExtraDescricao}
          min={formExtraMin}
          max={formExtraMax}
          fotoUrl={formExtraFotoUrl}
          tamanhos={formExtraTamanhos}
          erro={erroExtra}
          salvando={salvandoExtra}
          confirmarGratis={confirmarGratisExtra}
          inputRef={inputExtraRef}
          onFechar={fecharModalExtra}
          onSubmit={salvarExtra}
          onNomeChange={(valor) => {
            setFormExtraNome(valor)
            if (erroExtra) setErroExtra('')
            if (confirmarGratisExtra) setConfirmarGratisExtra(false)
          }}
          onDescricaoChange={setFormExtraDescricao}
          onMinChange={(valor) => {
            setFormExtraMin(valor)
            if (erroExtra) setErroExtra('')
          }}
          onMaxChange={(valor) => {
            setFormExtraMax(valor)
            if (erroExtra) setErroExtra('')
          }}
          onAbrirGaleria={() => setPainelFotosPara('extra')}
          onRemoverFoto={removerFotoExtra}
          onConfirmarGratisDismiss={() => setConfirmarGratisExtra(false)}
          onTamanhoChange={(id, campo, valor) => {
            atualizarTamanhoExtraForm(id, campo, valor)
            if (campo === 'codigo' && erroExtra) setErroExtra('')
          }}
          onAdicionarTamanho={() => {
            setFormExtraTamanhos((atual) => [
              ...atual,
              tamanhoFormVazio('', '0,00'),
            ])
            setConfirmarGratisExtra(false)
          }}
          onRemoverTamanho={(id) => {
            setFormExtraTamanhos((atual) =>
              atual.length <= 1 ? atual : atual.filter((t) => t.id !== id),
            )
            setConfirmarGratisExtra(false)
          }}
        />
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

      {excluirCategoriaId
        ? (() => {
            const cat = categorias.find((c) => c.id === excluirCategoriaId)
            if (!cat) return null
            const destinos = categorias.filter((c) => c.id !== cat.id)
            return (
              <ModalExcluirCategoria
                categoria={cat}
                destinos={destinos}
                salvando={salvandoExcluirCategoria}
                erro={erroExcluirCategoria}
                onFechar={fecharModalExcluirCategoria}
                onPausar={() => {
                  void pausarEmVezDeExcluir()
                }}
                onMoverEExcluir={(destinoId) => {
                  void confirmarExcluirCategoria({ moverParaId: destinoId })
                }}
                onExcluirTudo={() => {
                  void confirmarExcluirCategoria()
                }}
              />
            )
          })()
        : null}

      {excluirGrupoId
        ? (() => {
            const grupo = gruposExtras.find((g) => g.id === excluirGrupoId)
            if (!grupo) return null
            const destinos = gruposExtras.filter((g) => g.id !== grupo.id)
            return (
              <ModalExcluirGrupo
                grupo={grupo}
                destinos={destinos}
                rotuloItem={rotuloExtra}
                rotuloItens={rotuloExtras}
                salvando={salvandoExcluirGrupo}
                erro={erroExcluirGrupo}
                onFechar={fecharModalExcluirGrupo}
                onPausar={() => {
                  void pausarEmVezDeExcluirGrupo()
                }}
                onMoverEExcluir={(destinoId) => {
                  void confirmarExcluirGrupo({ moverParaId: destinoId })
                }}
                onExcluirTudo={() => {
                  void confirmarExcluirGrupo()
                }}
              />
            )
          })()
        : null}

      {modalConfirmacao ? (
        <ModalConfirmacaoView
          modal={modalConfirmacao}
          onCancelar={() => setModalConfirmacao(null)}
        />
      ) : null}
      </div>
    </div>
  )
}
