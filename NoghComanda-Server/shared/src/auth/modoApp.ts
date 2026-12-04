/**
 * Painel admin (conta e-mail) vs Client operador (usuário PIN).
 * Electron abre com ?modo=operador
 */

export type ModoApp = 'admin' | 'operador'

export function detectarModoApp(): ModoApp {
  try {
    const q = new URLSearchParams(window.location.search)
    if (q.get('modo') === 'operador') return 'operador'
  } catch {
    /* ignore */
  }
  // Electron userAgent costuma incluir "Electron"
  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)) {
    return 'operador'
  }
  return 'admin'
}

export function garantirQueryOperador() {
  if (detectarModoApp() !== 'operador') return
  try {
    const u = new URL(window.location.href)
    if (u.searchParams.get('modo') === 'operador') return
    u.searchParams.set('modo', 'operador')
    window.history.replaceState({}, '', u.toString())
  } catch {
    /* ignore */
  }
}
