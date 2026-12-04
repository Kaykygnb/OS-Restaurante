const badge = document.getElementById('badge')
const resumo = document.getElementById('resumo')
const meta = document.getElementById('meta')
const erroEl = document.getElementById('erro')
const ipsEl = document.getElementById('ips')
const portaEl = document.getElementById('porta')
const btnStart = document.getElementById('btnStart')
const btnStop = document.getElementById('btnStop')
const btnAdmin = document.getElementById('btnAdmin')
const btnUsuario = document.getElementById('btnUsuario')
const btnHealth = document.getElementById('btnHealth')

function pintar(st) {
  if (!st) return
  portaEl.value = String(st.porta || 4000)
  badge.textContent = st.rodando ? 'Online' : 'Parado'
  badge.className = `badge ${st.rodando ? 'on' : 'off'}`
  resumo.textContent = st.rodando
    ? `Servindo API e painéis na porta ${st.porta}.`
    : 'API parada. Clique em Iniciar.'

  const rows = [
    ['PID', st.pid ?? '—'],
    ['Modo', st.packaged ? 'Empacotado' : 'Dev'],
    ['Admin', st.urls?.admin || '—'],
    ['Usuário', st.urls?.usuario || '—'],
    ['API', st.urls?.api || '—'],
  ]
  meta.innerHTML = rows
    .map(([k, v]) => `<dt>${k}</dt><dd>${escapeHtml(String(v))}</dd>`)
    .join('')

  if (st.erro) {
    erroEl.hidden = false
    erroEl.textContent = st.erro
  } else {
    erroEl.hidden = true
    erroEl.textContent = ''
  }

  const ips = Array.isArray(st.ips) ? st.ips : []
  if (!ips.length) {
    ipsEl.innerHTML = '<li>Nenhum IPv4 de LAN detectado</li>'
  } else {
    ipsEl.innerHTML = ips
      .map(
        (ip) =>
          `<li><code>http://${escapeHtml(ip)}:${st.porta}/</code> · admin<br/><code>http://${escapeHtml(ip)}:${st.porta}/usuario/</code> · usuário</li>`,
      )
      .join('')
  }

  btnStart.disabled = Boolean(st.rodando)
  btnStop.disabled = !st.rodando
  btnAdmin.disabled = !st.rodando
  btnUsuario.disabled = !st.rodando
  btnHealth.disabled = !st.rodando
}

function escapeHtml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

async function refresh() {
  const st = await window.noghServer.status()
  pintar(st)
}

btnStart.addEventListener('click', () => {
  void (async () => {
    btnStart.disabled = true
    const porta = Number(portaEl.value) || 4000
    const r = await window.noghServer.iniciar(porta)
    pintar(r)
  })()
})

btnStop.addEventListener('click', () => {
  void (async () => {
    const st = await window.noghServer.parar()
    pintar(st)
  })()
})

btnAdmin.addEventListener('click', () => {
  void window.noghServer.abrir('admin')
})
btnUsuario.addEventListener('click', () => {
  void window.noghServer.abrir('usuario')
})
btnHealth.addEventListener('click', () => {
  void window.noghServer.abrir('health')
})

window.noghServer.onStatus(pintar)
void refresh()
setInterval(() => {
  void refresh()
}, 4000)
