/**
 * Contrato de foto de produto (Gerently).
 *
 * O front recorta/redimensiona antes do upload; o backend valida o resultado.
 *
 * - Proporção: 1:1 (quadrada)
 * - Dimensão alvo: 640 × 640 px
 * - Formato: WebP
 * - Tamanho máximo no disco: 500 KB
 * - Original no client: até 10 MB (antes do recorte)
 */

export const FOTO_PRODUTO = {
  /** Lado do quadrado em pixels. */
  ladoPx: 640,
  /** Proporção largura:altura. */
  proporcao: '1:1',
  /** Qualidade WebP sugerida no client (0–1). */
  qualidadeWebp: 0.82,
  /** Tamanho máximo do arquivo já processado (bytes). */
  maxBytes: 500_000,
  /** Tamanho máximo do arquivo original antes do recorte (bytes). */
  maxOriginalBytes: 10 * 1024 * 1024,
  /** Extensão / content-type aceitos no servidor. */
  formato: 'image/webp',
  extensao: 'webp',
};

/** Nome de arquivo seguro: uuid.webp */
export const NOME_ARQUIVO_SEGURO = /^[0-9a-f-]{36}\.webp$/i;
