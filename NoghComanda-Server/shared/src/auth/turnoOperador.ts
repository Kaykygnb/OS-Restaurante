/**
 * Turno de caixa do operador no painel.
 * O vínculo é por usuário (não por aparelho): quem abriu o caixa opera o PDV.
 */

export type TurnoOperador = {
  sessaoId: number
  caixaId: number
  caixaNome: string
  usuarioId: number
  usuarioNome: string
  abertoEm: string
}

const KEY = 'nogh_turno_operador'
const PDV_KEY = 'nogh_pdv_intent'

/** Marca que a próxima navegação para Vendas deve abrir o PDV (duas colunas). */
export function marcarAbrirPdv(): void {
  try {
    sessionStorage.setItem(PDV_KEY, '1')
  } catch {
    /* ignore */
  }
}

export function consumirAbrirPdv(): boolean {
  try {
    const v = sessionStorage.getItem(PDV_KEY)
    sessionStorage.removeItem(PDV_KEY)
    return v === '1'
  } catch {
    return false
  }
}

export function lerTurnoOperador(): TurnoOperador | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const t = JSON.parse(raw) as TurnoOperador
    if (!t?.sessaoId || !t?.usuarioId) return null
    return t
  } catch {
    return null
  }
}

export function gravarTurnoOperador(turno: TurnoOperador): void {
  localStorage.setItem(KEY, JSON.stringify(turno))
}

export function limparTurnoOperador(): void {
  localStorage.removeItem(KEY)
}

export function turnoDeSessao(s: {
  id: number
  caixaId: number
  caixaNome: string | null
  abertoPorUsuarioId: number
  abertoPorNome: string | null
  abertoEm: string
}): TurnoOperador {
  return {
    sessaoId: s.id,
    caixaId: s.caixaId,
    caixaNome: s.caixaNome ?? `Caixa #${s.caixaId}`,
    usuarioId: s.abertoPorUsuarioId,
    usuarioNome: s.abertoPorNome ?? 'Operador',
    abertoEm: s.abertoEm,
  }
}
