/**
 * Fotos de produto — contrato alinhado ao Gerently (`/api/uploads`).
 *
 * Especificação:
 * - Proporção 1:1 (quadrada)
 * - 640 × 640 px
 * - WebP qualidade ~0.82 (cai se precisar caber em 500 KB)
 * - Resultado ≤ 500 KB
 * - Original ≤ 10 MB
 */

import { API_BASE } from '../../config'
import { api } from '../../http'

export const FOTO_PRODUTO = {
  ladoPx: 640,
  proporcao: '1:1' as const,
  qualidadeWebp: 0.82,
  maxBytes: 500_000,
  maxOriginalBytes: 10 * 1024 * 1024,
}

export type FotoProdutoApi = {
  nome: string
  /** Caminho relativo para gravar em `produto.imageUrl` (ex.: `/uploads/uuid.webp`). */
  imageUrl: string
  bytes: number
  atualizadoEm: string
}

type UploadResposta = {
  imageUrl: string
  ladoPx: number
  proporcao: string
}

/**
 * Converte caminho da API (`/uploads/uuid.webp`) em URL absoluta para `<img>`.
 * Data URLs e http(s) passam direto.
 */
export function urlFotoProduto(caminho?: string | null): string | null {
  if (!caminho) return null
  if (
    caminho.startsWith('data:') ||
    caminho.startsWith('blob:') ||
    caminho.startsWith('http://') ||
    caminho.startsWith('https://')
  ) {
    return caminho
  }
  if (caminho.startsWith('/uploads/')) {
    return `${API_BASE}${caminho}`
  }
  if (caminho.startsWith('/api/uploads/')) {
    const origem = API_BASE.replace(/\/api\/?$/, '')
    return `${origem}${caminho}`
  }
  return caminho
}

/** Lista fotos já existentes no servidor (mais recentes primeiro). */
export function listarFotosProduto() {
  return api<FotoProdutoApi[]>('/uploads')
}

function canvasParaWebp(
  canvas: HTMLCanvasElement,
  qualidade: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (imagem) =>
        imagem
          ? resolve(imagem)
          : reject(new Error('Falha ao preparar a imagem')),
      'image/webp',
      qualidade,
    )
  })
}

/**
 * Recorta cover central para 640×640 e exporta WebP.
 * Tenta qualidade 0.82 e reduz até caber em 500 KB.
 */
export async function prepararWebpQuadrado(arquivo: File): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem')
  }
  if (arquivo.size > FOTO_PRODUTO.maxOriginalBytes) {
    throw new Error('A imagem original deve ter até 10 MB')
  }

  const bitmap = await createImageBitmap(arquivo)
  const lado = FOTO_PRODUTO.ladoPx
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = lado
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Não foi possível preparar a imagem neste navegador')
  }

  const escala = Math.max(lado / bitmap.width, lado / bitmap.height)
  const largura = bitmap.width * escala
  const altura = bitmap.height * escala
  ctx.drawImage(bitmap, (lado - largura) / 2, (lado - altura) / 2, largura, altura)
  bitmap.close()

  let qualidade = FOTO_PRODUTO.qualidadeWebp
  let blob = await canvasParaWebp(canvas, qualidade)

  while (blob.size > FOTO_PRODUTO.maxBytes && qualidade > 0.45) {
    qualidade = Math.round((qualidade - 0.08) * 100) / 100
    blob = await canvasParaWebp(canvas, qualidade)
  }

  if (blob.size > FOTO_PRODUTO.maxBytes) {
    throw new Error('Não foi possível comprimir a imagem para até 500 KB')
  }

  return blob
}

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result))
    leitor.onerror = () => reject(new Error('Falha ao ler a imagem'))
    leitor.readAsDataURL(blob)
  })
}

/**
 * Processa o arquivo e envia ao Gerently.
 * @returns caminho relativo `/uploads/uuid.webp` (gravar em `produto.imageUrl`)
 */
export async function enviarFotoProduto(arquivo: File): Promise<string> {
  const blob = await prepararWebpQuadrado(arquivo)
  const dataUrl = await blobParaDataUrl(blob)
  const resposta = await api<UploadResposta>('/uploads', {
    method: 'POST',
    body: JSON.stringify({ imagem: dataUrl }),
  })
  return resposta.imageUrl
}
