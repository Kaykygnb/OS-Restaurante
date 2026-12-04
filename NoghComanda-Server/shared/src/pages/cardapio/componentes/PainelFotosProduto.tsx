/**
 * Painel para escolher foto de produto:
 * - grade com imagens já enviadas
 * - botão para adicionar nova (crop 1:1 → 640 WebP → upload)
 */

import { useEffect, useRef, useState } from 'react'
import {
  FOTO_PRODUTO,
  enviarFotoProduto,
  listarFotosProduto,
  urlFotoProduto,
  type FotoProdutoApi,
} from '../../../api/cardapio/imagens'
import { ApiError } from '../../../api/http'
import './PainelFotosProduto.css'

type Props = {
  /** Caminho relativo selecionado (`/uploads/...`) ou null. */
  selecionada: string | null
  onEscolher: (imageUrl: string) => void
  onFechar: () => void
}

export default function PainelFotosProduto({
  selecionada,
  onEscolher,
  onFechar,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [fotos, setFotos] = useState<FotoProdutoApi[]>([])
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      setFotos(await listarFotosProduto())
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Não foi possível carregar as imagens.',
      )
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  async function onArquivoNovo(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return

    if (!arquivo.type.startsWith('image/')) {
      setErro('Selecione um arquivo de imagem (JPG, PNG, WebP…).')
      return
    }
    if (arquivo.size > FOTO_PRODUTO.maxOriginalBytes) {
      setErro('A imagem original deve ter até 10 MB.')
      return
    }

    setEnviando(true)
    setErro('')
    try {
      const imageUrl = await enviarFotoProduto(arquivo)
      await carregar()
      onEscolher(imageUrl)
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Não foi possível enviar a imagem.',
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div
      className="modal-overlay painel-fotos-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !enviando) onFechar()
      }}
    >
      <div
        className="modal-painel painel-fotos"
        role="dialog"
        aria-modal="true"
        aria-labelledby="painel-fotos-titulo"
      >
        <header className="modal-cab">
          <h2 id="painel-fotos-titulo">Fotos do cardápio</h2>
          <button
            type="button"
            className="btn"
            onClick={onFechar}
            disabled={enviando}
            aria-label="Fechar"
          >
            Fechar
          </button>
        </header>

        <p className="painel-fotos-hint">
          Escolha uma imagem existente ou adicione uma nova. Novas fotos são
          recortadas em {FOTO_PRODUTO.ladoPx}×{FOTO_PRODUTO.ladoPx} px (1:1) e
          salvas em WebP (até 500 KB). Original até 10 MB.
        </p>

        <div className="painel-fotos-acoes">
          <button
            type="button"
            className="btn btn-pri"
            disabled={enviando}
            onClick={() => inputRef.current?.click()}
          >
            {enviando ? 'Enviando…' : '+ Adicionar nova'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={enviando || carregando}
            onClick={() => void carregar()}
          >
            Atualizar
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="foto-produto-input"
            onChange={(e) => void onArquivoNovo(e)}
          />
        </div>

        {erro ? (
          <p className="modal-erro" role="alert">
            {erro}
          </p>
        ) : null}

        {carregando ? (
          <p className="painel-fotos-vazio">Carregando imagens…</p>
        ) : fotos.length === 0 ? (
          <p className="painel-fotos-vazio">
            Nenhuma imagem ainda. Clique em “Adicionar nova”.
          </p>
        ) : (
          <ul className="painel-fotos-grade">
            {fotos.map((foto) => {
              const src = urlFotoProduto(foto.imageUrl)
              const ativa = selecionada === foto.imageUrl
              return (
                <li key={foto.nome}>
                  <button
                    type="button"
                    className={`painel-fotos-item${ativa ? ' ativa' : ''}`}
                    disabled={enviando}
                    onClick={() => onEscolher(foto.imageUrl)}
                    aria-pressed={ativa}
                    aria-label={
                      ativa ? 'Imagem selecionada' : 'Usar esta imagem'
                    }
                  >
                    {src ? <img src={src} alt="" /> : null}
                    {ativa ? <span className="painel-fotos-check">✓</span> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
