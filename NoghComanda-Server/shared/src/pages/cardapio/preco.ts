import { ApiError } from '../../api/http'
import type { Tamanho, TamanhoForm } from './tipos'

export function mensagemErroApi(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function uid() {
  return crypto.randomUUID()
}

export function formatarPreco(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

/** Aceita "10,50" / "10.50" / "1.234,56" → centavos (int). */
export function parsePreco(texto: string) {
  const limpo = texto.trim().replace(/[^\d,.-]/g, '')
  if (!limpo) return NaN
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.')
  return Math.round(Number(normalizado) * 100)
}

export function centavosParaTexto(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function tamanhoFormVazio(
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

export function tamanhoParaForm(t: Tamanho): TamanhoForm {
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

export function parseEscolhas(texto: string): number | null {
  const n = Number(texto.trim())
  if (!Number.isSafeInteger(n) || n < 0) return null
  return n
}

export function reordenar<T extends { id: string }>(
  lista: T[],
  origemId: string,
  destinoId: string,
) {
  if (origemId === destinoId) return lista
  const origem = lista.findIndex((item) => item.id === origemId)
  const destino = lista.findIndex((item) => item.id === destinoId)
  if (origem < 0 || destino < 0) return lista
  const copia = [...lista]
  const [movido] = copia.splice(origem, 1)
  copia.splice(destino, 0, movido)
  return copia
}

/** Id numérico da API (tamanhos novos no form usam UUID local). */
export function idTamanhoDaApi(id: string): number | null {
  if (!/^\d+$/.test(id)) return null
  const n = Number(id)
  return Number.isFinite(n) ? n : null
}
