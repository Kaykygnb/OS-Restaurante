import { useEffect, useRef, useState } from 'react'
import { listarCategorias } from '../../api/cardapio/categorias'
import {
  atualizarImpressora,
  criarImpressora,
  definirCategoriasImpressora,
  listarImpressoras,
  listarImpressorasSistema,
  removerImpressora,
  testarImpressora,
  type ImpressoraApi,
  type ImpressoraSistemaApi,
  type LarguraPapelMm,
  type TipoConexaoApi,
} from '../../api/impressao/impressoras'
import {
  LABEL_CONEXAO,
  LABEL_STATUS_IMP,
  mensagemErro,
} from './labels'
import './Impressoras.css'

type CategoriaOpt = { id: string; nome: string }

type FormImp = {
  nome: string
  tipoConexao: TipoConexaoApi
  ip: string
  porta: string
  nomeSistema: string
  larguraPapelMm: LarguraPapelMm
  temGaveta: boolean
  temGuilhotina: boolean
}

const FORM_VAZIO: FormImp = {
  nome: '',
  tipoConexao: 'REDE',
  ip: '',
  porta: '9100',
  nomeSistema: '',
  larguraPapelMm: 80,
  temGaveta: false,
  temGuilhotina: true,
}

export default function Impressoras() {
  const [lista, setLista] = useState<ImpressoraApi[]>([])
  const [categorias, setCategorias] = useState<CategoriaOpt[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [modal, setModal] = useState<'criar' | 'editar' | null>(null)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [form, setForm] = useState<FormImp>(FORM_VAZIO)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [testandoId, setTestandoId] = useState<number | null>(null)
  const [catsModalId, setCatsModalId] = useState<number | null>(null)
  const [catsSelecionadas, setCatsSelecionadas] = useState<string[]>([])
  const [confirmExcluir, setConfirmExcluir] = useState<ImpressoraApi | null>(
    null,
  )
  const [sistemaLista, setSistemaLista] = useState<ImpressoraSistemaApi[]>([])
  const [sistemaAviso, setSistemaAviso] = useState<string | null>(null)
  const [sistemaPlataforma, setSistemaPlataforma] = useState('')
  const [carregandoSistema, setCarregandoSistema] = useState(false)
  const [erroSistema, setErroSistema] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      const [imps, cats] = await Promise.all([
        listarImpressoras(true),
        listarCategorias(true),
      ])
      setLista(imps)
      setCategorias(
        cats
          .filter((c) => !/\.__del\.\d+$/.test(c.nome))
          .map((c) => ({ id: String(c.id), nome: c.nome })),
      )
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível carregar as impressoras.'))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  useEffect(() => {
    if (modal) inputRef.current?.focus()
  }, [modal])

  async function buscarDoSistema(opts?: { preencherSeVazio?: boolean }) {
    setCarregandoSistema(true)
    setErroSistema('')
    setSistemaAviso(null)
    try {
      const r = await listarImpressorasSistema()
      const items = r.impressoras ?? []
      setSistemaLista(items)
      setSistemaPlataforma(r.plataforma ?? '')
      setSistemaAviso(r.aviso)
      if (opts?.preencherSeVazio !== false) {
        const padrao = items.find((p) => p.padrao) ?? items[0]
        if (padrao) {
          setForm((f) => ({
            ...f,
            nomeSistema: f.nomeSistema.trim() ? f.nomeSistema : padrao.nome,
            nome: f.nome.trim() ? f.nome : padrao.nome,
          }))
        }
      }
    } catch (err) {
      setErroSistema(
        mensagemErro(err, 'Não foi possível listar impressoras do sistema.'),
      )
      setSistemaLista([])
    } finally {
      setCarregandoSistema(false)
    }
  }

  function abrirCriar() {
    setModal('criar')
    setEditandoId(null)
    setForm(FORM_VAZIO)
    setErroForm('')
    setErroSistema('')
    setSistemaLista([])
    setSistemaAviso(null)
  }

  function abrirEditar(imp: ImpressoraApi) {
    setModal('editar')
    setEditandoId(imp.id)
    setForm({
      nome: imp.nome,
      tipoConexao: imp.tipoConexao,
      ip: imp.ip ?? '',
      porta: String(imp.porta ?? 9100),
      nomeSistema: imp.nomeSistema ?? '',
      larguraPapelMm: (imp.larguraPapelMm === 58 ? 58 : 80) as LarguraPapelMm,
      temGaveta: imp.temGaveta,
      temGuilhotina: imp.temGuilhotina,
    })
    setErroForm('')
    setErroSistema('')
    setSistemaLista([])
    setSistemaAviso(null)
    if (imp.tipoConexao === 'SISTEMA') {
      void buscarDoSistema({ preencherSeVazio: false })
    }
  }

  function fecharModal() {
    if (salvando) return
    setModal(null)
    setErroForm('')
    setErroSistema('')
  }

  function trocarTipoConexao(tipo: TipoConexaoApi) {
    setForm((f) => ({ ...f, tipoConexao: tipo }))
    setErroForm('')
    if (tipo === 'SISTEMA' && sistemaLista.length === 0) {
      void buscarDoSistema()
    }
  }

  function bodyDoForm() {
    const porta = Number(form.porta)
    return {
      nome: form.nome.trim(),
      tipoConexao: form.tipoConexao,
      ip: form.tipoConexao === 'REDE' ? form.ip.trim() || null : null,
      porta: Number.isFinite(porta) ? porta : 9100,
      nomeSistema:
        form.tipoConexao === 'SISTEMA' ? form.nomeSistema.trim() || null : null,
      larguraPapelMm: form.larguraPapelMm,
      temGaveta: form.temGaveta,
      temGuilhotina: form.temGuilhotina,
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    if (form.nome.trim().length < 2) {
      setErroForm('Informe um nome com pelo menos 2 caracteres.')
      return
    }
    if (form.tipoConexao === 'REDE' && !form.ip.trim()) {
      setErroForm('Informe o IP da impressora de rede.')
      return
    }
    if (form.tipoConexao === 'SISTEMA' && !form.nomeSistema.trim()) {
      setErroForm('Informe o nome no sistema.')
      return
    }

    void (async () => {
      setSalvando(true)
      setErroForm('')
      try {
        const body = bodyDoForm()
        if (modal === 'criar') {
          const criada = await criarImpressora(body)
          setLista((atual) =>
            [...atual, criada].sort((a, b) => a.nome.localeCompare(b.nome)),
          )
        } else if (editandoId != null) {
          const atualizada = await atualizarImpressora(editandoId, body)
          setLista((atual) =>
            atual.map((i) => (i.id === atualizada.id ? atualizada : i)),
          )
        }
        setModal(null)
      } catch (err) {
        setErroForm(mensagemErro(err, 'Não foi possível salvar.'))
      } finally {
        setSalvando(false)
      }
    })()
  }

  function alternarPausa(imp: ImpressoraApi) {
    void (async () => {
      try {
        const atualizada = await atualizarImpressora(imp.id, {
          status: !imp.status,
        })
        setLista((atual) =>
          atual.map((i) => (i.id === atualizada.id ? atualizada : i)),
        )
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível atualizar o status.'))
      }
    })()
  }

  function testar(imp: ImpressoraApi) {
    void (async () => {
      setTestandoId(imp.id)
      setAviso('')
      try {
        const r = await testarImpressora(imp.id)
        if (r.impressora) {
          setLista((atual) =>
            atual.map((i) => (i.id === r.impressora.id ? r.impressora : i)),
          )
        }
        setAviso(r.ok ? r.mensagem : `Falha: ${r.mensagem}`)
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível testar.'))
      } finally {
        setTestandoId(null)
      }
    })()
  }

  function abrirCategorias(imp: ImpressoraApi) {
    setCatsModalId(imp.id)
    setCatsSelecionadas((imp.categoriaIds ?? []).map(String))
  }

  function salvarCategorias() {
    if (catsModalId == null) return
    void (async () => {
      setSalvando(true)
      try {
        const atualizada = await definirCategoriasImpressora(
          catsModalId,
          catsSelecionadas,
        )
        setLista((atual) =>
          atual.map((i) => (i.id === atualizada.id ? atualizada : i)),
        )
        setCatsModalId(null)
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível salvar as categorias.'))
      } finally {
        setSalvando(false)
      }
    })()
  }

  function excluirConfirmado() {
    if (!confirmExcluir) return
    void (async () => {
      try {
        await removerImpressora(confirmExcluir.id)
        setLista((atual) => atual.filter((i) => i.id !== confirmExcluir.id))
        setConfirmExcluir(null)
      } catch (err) {
        setConfirmExcluir(null)
        setErro(mensagemErro(err, 'Não foi possível excluir.'))
      }
    })()
  }

  const impCats = lista.find((i) => i.id === catsModalId)

  return (
    <section className="cfg-secao">
      <div className="cfg-secao-cab">
        <div>
          <h2>Impressoras</h2>
          <p>Cadastro, envio de cupom de teste e categorias de produção.</p>
        </div>
        <button type="button" className="btn btn-pri" onClick={abrirCriar}>
          Nova impressora
        </button>
      </div>

      {erro ? (
        <p className="cfg-banner erro" role="alert">
          {erro}
        </p>
      ) : null}
      {aviso ? (
        <p className="cfg-banner aviso" role="status">
          {aviso}
        </p>
      ) : null}

      {carregando ? (
        <div className="cfg-vazio">
          <h3>Carregando…</h3>
        </div>
      ) : lista.length === 0 ? (
        <div className="cfg-vazio">
          <h3>Nenhuma impressora</h3>
          <p>Cadastre a primeira para roteamento de documentos.</p>
          <button type="button" className="btn btn-pri" onClick={abrirCriar}>
            Cadastrar
          </button>
        </div>
      ) : (
        <ul className="imp-lista">
          {lista.map((imp) => {
            const pausada = !imp.status
            return (
              <li
                key={imp.id}
                className={`imp-card${pausada ? ' pausado' : ''}`}
              >
                <div className="imp-info">
                  <div className="imp-topo">
                    <strong>{imp.nome}</strong>
                    <span
                      className={`imp-chip status-${imp.ultimoStatus.toLowerCase()}`}
                    >
                      {LABEL_STATUS_IMP[imp.ultimoStatus] ?? imp.ultimoStatus}
                    </span>
                    {pausada ? (
                      <span className="imp-chip pausa">Pausada</span>
                    ) : null}
                  </div>
                  <p className="imp-meta">
                    {LABEL_CONEXAO[imp.tipoConexao]}
                    {imp.tipoConexao === 'REDE'
                      ? ` · ${imp.ip}:${imp.porta}`
                      : ` · ${imp.nomeSistema || '—'}`}
                    {` · ${imp.larguraPapelMm} mm`}
                    {imp.temGaveta ? ' · Gaveta' : ''}
                  </p>
                  {imp.categoriaIds.length ? (
                    <p className="imp-meta">
                      Produção:{' '}
                      {imp.categoriaIds
                        .map(
                          (id) =>
                            categorias.find((c) => c.id === String(id))?.nome ??
                            `#${id}`,
                        )
                        .join(', ')}
                    </p>
                  ) : (
                    <p className="imp-meta muted">
                      Sem categorias de produção
                    </p>
                  )}
                  {imp.ultimoErro ? (
                    <p className="imp-erro" title={imp.ultimoErro}>
                      {imp.ultimoErro}
                    </p>
                  ) : null}
                </div>
                <div className="imp-acoes">
                  <button
                    type="button"
                    className="btn"
                    disabled={testandoId === imp.id}
                    onClick={() => testar(imp)}
                  >
                    {testandoId === imp.id ? 'Testando…' : 'Testar'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => abrirCategorias(imp)}
                  >
                    Categorias
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => abrirEditar(imp)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className={`btn btn-pausa${pausada ? ' ativo' : ''}`}
                    onClick={() => alternarPausa(imp)}
                  >
                    {pausada ? 'Despausar' : 'Pausar'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-perigo"
                    onClick={() => setConfirmExcluir(imp)}
                  >
                    Excluir
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {modal ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fecharModal()
          }}
        >
          <form
            className="modal-painel"
            onSubmit={salvar}
            role="dialog"
            aria-modal="true"
          >
            <header className="modal-cab">
              <h2>
                {modal === 'criar' ? 'Nova impressora' : 'Editar impressora'}
              </h2>
              <button type="button" className="btn" onClick={fecharModal}>
                Fechar
              </button>
            </header>

            <label className="fld">
              <span>Nome</span>
              <input
                ref={inputRef}
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Ex: Cozinha"
                maxLength={60}
                disabled={salvando}
              />
            </label>

            <label className="fld">
              <span>Conexão</span>
              <select
                value={form.tipoConexao}
                onChange={(e) =>
                  trocarTipoConexao(e.target.value as TipoConexaoApi)
                }
                disabled={salvando}
              >
                <option value="REDE">Rede (IP)</option>
                <option value="SISTEMA">Sistema (spooler)</option>
              </select>
            </label>

            {form.tipoConexao === 'REDE' ? (
              <div className="cfg-grid-2">
                <label className="fld">
                  <span>IP</span>
                  <input
                    value={form.ip}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ip: e.target.value }))
                    }
                    placeholder="192.168.0.50"
                    disabled={salvando}
                  />
                </label>
                <label className="fld">
                  <span>Porta</span>
                  <input
                    inputMode="numeric"
                    value={form.porta}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, porta: e.target.value }))
                    }
                    placeholder="9100"
                    disabled={salvando}
                  />
                </label>
              </div>
            ) : (
              <div className="imp-sistema-bloco">
                <div className="imp-sistema-cab">
                  <span className="fld-label">Impressora do sistema</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void buscarDoSistema()}
                    disabled={salvando || carregandoSistema}
                  >
                    {carregandoSistema ? 'Buscando…' : 'Buscar do sistema'}
                  </button>
                </div>

                {sistemaLista.length > 0 ? (
                  <ul
                    className="imp-sistema-lista"
                    role="listbox"
                    aria-label="Impressoras do sistema"
                  >
                    {sistemaLista.map((p) => {
                      const selecionada = form.nomeSistema === p.nome
                      return (
                        <li key={p.nome}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={selecionada}
                            className={`imp-sistema-item${selecionada ? ' ativa' : ''}`}
                            disabled={salvando || carregandoSistema}
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                nomeSistema: p.nome,
                                nome: f.nome.trim() ? f.nome : p.nome,
                              }))
                            }
                          >
                            <span className="imp-sistema-item-topo">
                              <strong title={p.nome}>{p.nome}</strong>
                              {p.padrao ? (
                                <span className="imp-chip">Padrão</span>
                              ) : null}
                            </span>
                            {p.porta ? (
                              <span className="imp-sistema-porta" title={p.porta}>
                                {p.porta}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <label className="fld">
                    <span>Nome no spooler</span>
                    <input
                      value={form.nomeSistema}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          nomeSistema: e.target.value,
                        }))
                      }
                      placeholder="Busque do sistema ou digite o nome exato"
                      disabled={salvando || carregandoSistema}
                    />
                  </label>
                )}

                {form.nomeSistema &&
                sistemaLista.length > 0 &&
                !sistemaLista.some((p) => p.nome === form.nomeSistema) ? (
                  <p className="modal-hint">
                    Atual: <strong>{form.nomeSistema}</strong> (não está na
                    lista do SO)
                  </p>
                ) : null}

                {sistemaPlataforma ? (
                  <p className="modal-hint">
                    Plataforma: {sistemaPlataforma}
                    {sistemaLista.length
                      ? ` · ${sistemaLista.length} encontrada(s)`
                      : ''}
                  </p>
                ) : null}
                {sistemaAviso ? (
                  <p className="modal-hint">{sistemaAviso}</p>
                ) : null}
                {erroSistema ? (
                  <p className="modal-erro" role="alert">
                    {erroSistema}
                  </p>
                ) : null}
              </div>
            )}

            <label className="fld">
              <span>Papel</span>
              <select
                value={form.larguraPapelMm}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    larguraPapelMm: Number(e.target.value) as LarguraPapelMm,
                  }))
                }
                disabled={salvando}
              >
                <option value={58}>58 mm</option>
                <option value={80}>80 mm</option>
              </select>
            </label>

            <div className="cfg-checks">
              <label className="check-item">
                <input
                  type="checkbox"
                  checked={form.temGuilhotina}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, temGuilhotina: e.target.checked }))
                  }
                  disabled={salvando}
                />
                <span>Guilhotina</span>
              </label>
              <label className="check-item">
                <input
                  type="checkbox"
                  checked={form.temGaveta}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, temGaveta: e.target.checked }))
                  }
                  disabled={salvando}
                />
                <span>Gaveta</span>
              </label>
            </div>

            {erroForm ? (
              <p className="modal-erro" role="alert">
                {erroForm}
              </p>
            ) : null}

            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={fecharModal}
                disabled={salvando}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-pri"
                disabled={salvando}
              >
                {salvando
                  ? 'Salvando…'
                  : modal === 'criar'
                    ? 'Criar'
                    : 'Salvar'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {catsModalId != null && impCats ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !salvando) setCatsModalId(null)
          }}
        >
          <div className="modal-painel" role="dialog" aria-modal="true">
            <header className="modal-cab">
              <h2>Categorias · {impCats.nome}</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setCatsModalId(null)}
                disabled={salvando}
              >
                Fechar
              </button>
            </header>
            <p className="modal-hint">
              Usado no roteamento de <strong>produção</strong> (cozinha/bar).
            </p>
            {categorias.length === 0 ? (
              <p className="modal-hint">Nenhuma categoria no catálogo.</p>
            ) : (
              <div className="check-lista">
                {categorias.map((cat) => {
                  const marcado = catsSelecionadas.includes(cat.id)
                  return (
                    <label key={cat.id} className="check-item">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() =>
                          setCatsSelecionadas((atual) =>
                            marcado
                              ? atual.filter((id) => id !== cat.id)
                              : [...atual, cat.id],
                          )
                        }
                        disabled={salvando}
                      />
                      <span>{cat.nome}</span>
                    </label>
                  )
                })}
              </div>
            )}
            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={() => setCatsModalId(null)}
                disabled={salvando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-pri"
                onClick={salvarCategorias}
                disabled={salvando}
              >
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </footer>
          </div>
        </div>
      ) : null}

      {confirmExcluir ? (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmExcluir(null)
          }}
        >
          <div className="modal-painel" role="dialog" aria-modal="true">
            <header className="modal-cab">
              <h2>Excluir impressora</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmExcluir(null)}
              >
                Fechar
              </button>
            </header>
            <p className="modal-confirm-msg">
              Excluir &quot;{confirmExcluir.nome}&quot;? (soft-delete)
            </p>
            <footer className="modal-acoes">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmExcluir(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-pri btn-perigo"
                onClick={excluirConfirmado}
              >
                Excluir
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </section>
  )
}
