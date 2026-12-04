import { useState, type RefObject } from 'react'
import { controlarRevendaApi } from '../../../api/estoque'
import FichaTecnicaEditor from '../../estoque/FichaTecnicaEditor'
import CampoFoto from './CampoFoto'
import ComboComposicaoForm, {
  type OpcaoTamanhoCombo,
} from './ComboComposicaoForm'
import FiscalProdutoForm, {
  type PadroesFiscaisLoja,
} from './FiscalProdutoForm'
import TamanhosForm from './TamanhosForm'
import type {
  ComboComposicaoItem,
  FiscalProdutoForm as FiscalForm,
  ModalProduto as ModalProdutoState,
  ModoProduto,
  TamanhoForm,
} from '../tipos'
import { parsePreco } from '../preco'

type Props = {
  modal: ModalProdutoState
  nome: string
  descricao: string
  modo: ModoProduto
  tamanhos: TamanhoForm[]
  fotoUrl: string | null
  composicao: ComboComposicaoItem[]
  opcoesCombo: OpcaoTamanhoCombo[]
  fiscal: FiscalForm
  fiscalAberto: boolean
  padroesFiscais?: PadroesFiscaisLoja | null
  erro: string
  salvando: boolean
  confirmarGratis: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onFechar: () => void
  onSubmit: (e: React.FormEvent) => void
  onNomeChange: (valor: string) => void
  onDescricaoChange: (valor: string) => void
  onModoChange: (modo: ModoProduto) => void
  onAbrirGaleria: () => void
  onRemoverFoto: () => void
  onConfirmarGratisDismiss: () => void
  onTamanhoChange: (
    id: string,
    campo: Exclude<keyof TamanhoForm, 'id'>,
    valor: string,
  ) => void
  onAdicionarTamanho: () => void
  onRemoverTamanho: (id: string) => void
  onAdicionarComposicao: (tamanhoId: string) => void
  onQuantidadeComposicao: (id: string, quantidade: number) => void
  onRemoverComposicao: (id: string) => void
  onUsarSomaComoPreco: (somaCentavos: number) => void
  onFiscalChange: (campo: keyof FiscalForm, valor: string) => void
  onFiscalToggle: () => void
}

export default function ModalProduto({
  modal,
  nome,
  descricao,
  modo,
  tamanhos,
  fotoUrl,
  composicao,
  opcoesCombo,
  fiscal,
  fiscalAberto,
  padroesFiscais,
  erro,
  salvando,
  confirmarGratis,
  inputRef,
  onFechar,
  onSubmit,
  onNomeChange,
  onDescricaoChange,
  onModoChange,
  onAbrirGaleria,
  onRemoverFoto,
  onConfirmarGratisDismiss,
  onTamanhoChange,
  onAdicionarTamanho,
  onRemoverTamanho,
  onAdicionarComposicao,
  onQuantidadeComposicao,
  onRemoverComposicao,
  onUsarSomaComoPreco,
  onFiscalChange,
  onFiscalToggle,
}: Props) {
  const ehCombo = modal.tipo === 'combo'
  const [abaInterna, setAbaInterna] = useState<'dados' | 'ficha'>('dados')
  const [tamanhoFichaIdx, setTamanhoFichaIdx] = useState(0)
  const [msgEstoque, setMsgEstoque] = useState('')
  const [busyEstoque, setBusyEstoque] = useState(false)

  const tamanhoFicha = tamanhos[tamanhoFichaIdx]
  const tamanhoApiId = Number(tamanhoFicha?.id)
  const podeFicha =
    modal.modo === 'editar' &&
    Number.isFinite(tamanhoApiId) &&
    tamanhoApiId > 0

  async function controlarEstoqueRevenda() {
    if (!podeFicha || !tamanhoFicha) return
    setBusyEstoque(true)
    setMsgEstoque('')
    try {
      await controlarRevendaApi({
        tamanhoId: tamanhoApiId,
        nome: nome || tamanhoFicha.nome,
      })
      setMsgEstoque(
        'Estoque ligado: item de revenda + ficha 1 un criados. Ajuste na aba Ficha técnica se precisar.',
      )
      setAbaInterna('ficha')
    } catch (e) {
      setMsgEstoque(e instanceof Error ? e.message : 'Falha ao ligar estoque')
    } finally {
      setBusyEstoque(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      <form
        className="modal-painel modal-painel-largo"
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-produto-titulo"
      >
        <header className="modal-cab">
          <h2 id="modal-produto-titulo">
            {modal.modo === 'editar'
              ? ehCombo
                ? 'Editar combo'
                : 'Editar item'
              : ehCombo
                ? 'Novo combo'
                : 'Novo item'}
          </h2>
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            aria-label="Fechar"
          >
            Fechar
          </button>
        </header>

        {ehCombo ? (
          <p className="modal-hint">
            Um combo é um conjunto de itens desta categoria, com preço próprio.
            Monte os produtos, veja a soma sugerida e informe o valor que a
            loja vai cobrar.
          </p>
        ) : null}

        {podeFicha && !ehCombo ? (
          <div className="modal-subabas" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              className={`btn ${abaInterna === 'dados' ? 'btn-pri' : ''}`}
              onClick={() => setAbaInterna('dados')}
            >
              Dados
            </button>
            <button
              type="button"
              className={`btn ${abaInterna === 'ficha' ? 'btn-pri' : ''}`}
              onClick={() => setAbaInterna('ficha')}
            >
              Ficha técnica
            </button>
          </div>
        ) : null}

        {abaInterna === 'ficha' && podeFicha && !ehCombo ? (
          <>
            {tamanhos.length > 1 ? (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {tamanhos.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn ${i === tamanhoFichaIdx ? 'btn-pri' : ''}`}
                    onClick={() => setTamanhoFichaIdx(i)}
                  >
                    {t.nome || `Tamanho ${i + 1}`}
                  </button>
                ))}
              </div>
            ) : null}
            {modo === 'pronto' ? (
              <button
                type="button"
                className="btn"
                disabled={busyEstoque}
                onClick={() => void controlarEstoqueRevenda()}
                style={{ marginBottom: 8 }}
              >
                {busyEstoque
                  ? 'Ligando…'
                  : 'Controlar estoque (criar item revenda 1:1)'}
              </button>
            ) : null}
            {msgEstoque ? <p className="modal-hint">{msgEstoque}</p> : null}
            <FichaTecnicaEditor
              tamanhoId={tamanhoApiId}
              precoVendaCentavos={
                parsePreco(tamanhoFicha?.precoTexto || '0') || 0
              }
            />
          </>
        ) : null}

        {abaInterna === 'dados' ? (
          <>
        <CampoFoto
          label={ehCombo ? 'Foto do combo' : 'Foto do produto'}
          fotoUrl={fotoUrl}
          onAbrirGaleria={onAbrirGaleria}
          onRemover={fotoUrl ? onRemoverFoto : undefined}
        />

        <label className="fld">
          <span>Nome</span>
          <input
            ref={inputRef}
            value={nome}
            onChange={(e) => onNomeChange(e.target.value)}
            placeholder={
              ehCombo ? 'Ex: Combo Família' : 'Ex: Pastel Frango Catupiry'
            }
            maxLength={80}
          />
        </label>

        <label className="fld">
          <span>Descrição</span>
          <textarea
            value={descricao}
            onChange={(e) => onDescricaoChange(e.target.value)}
            placeholder={
              ehCombo
                ? 'O que vem no combo, observação para o cliente…'
                : 'Como o produto é feito, ingredientes, observação…'
            }
            rows={3}
            maxLength={240}
          />
        </label>

        <label className="fld">
          <span>Tipo de venda</span>
          <select
            value={modo}
            onChange={(e) => onModoChange(e.target.value as ModoProduto)}
          >
            <option value="preparo">Exige preparo</option>
            <option value="pronto">Pronto p/ venda</option>
          </select>
        </label>

        {ehCombo ? (
          <ComboComposicaoForm
            composicao={composicao}
            opcoes={opcoesCombo}
            disabled={salvando}
            onAdicionar={onAdicionarComposicao}
            onQuantidadeChange={onQuantidadeComposicao}
            onRemover={onRemoverComposicao}
            onUsarSomaComoPreco={onUsarSomaComoPreco}
          />
        ) : null}

        <TamanhosForm
          tamanhos={tamanhos}
          titulo={
            ehCombo
              ? '2. Preço do combo (você define)'
              : 'Tamanhos, códigos, custo e preços'
          }
          mostrarCodigoBarras
          disabled={salvando}
          onChange={onTamanhoChange}
          onAdicionar={onAdicionarTamanho}
          onRemover={onRemoverTamanho}
        />

        <FiscalProdutoForm
          valor={fiscal}
          nomeProduto={nome}
          padroes={padroesFiscais}
          disabled={salvando}
          aberto={fiscalAberto}
          onToggle={onFiscalToggle}
          onChange={onFiscalChange}
        />

        {confirmarGratis ? (
          <div className="modal-aviso-gratis" role="status">
            <p>
              Há tamanho com preço R$ 0,00. Este{' '}
              {ehCombo ? 'combo' : 'produto'} é <strong>grátis</strong> mesmo?
            </p>
            <div className="modal-aviso-gratis-acoes">
              <button
                type="button"
                className="btn"
                onClick={onConfirmarGratisDismiss}
              >
                Revisar preço
              </button>
              <button type="submit" className="btn btn-pri">
                Sim, é grátis
              </button>
            </div>
          </div>
        ) : null}

        {erro ? (
          <p className="modal-erro" role="alert">
            {erro}
          </p>
        ) : null}

        <footer className="modal-acoes">
          <button type="button" className="btn" onClick={onFechar}>
            Cancelar
          </button>
          {!confirmarGratis ? (
            <button
              type="submit"
              className="btn btn-pri"
              disabled={salvando}
            >
              {salvando
                ? 'Salvando…'
                : modal.modo === 'editar'
                  ? 'Salvar'
                  : ehCombo
                    ? 'Criar combo'
                    : 'Criar item'}
            </button>
          ) : null}
        </footer>
          </>
        ) : null}
      </form>
    </div>
  )
}
