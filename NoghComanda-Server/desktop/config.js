const meta = document.getElementById('meta')
const ipsEl = document.getElementById('ips')
const portaEl = document.getElementById('porta')
const urlsHint = document.getElementById('urlsHint')
const erroEl = document.getElementById('erro')
const okEl = document.getElementById('ok')

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function mostrarErro(msg) {
  erroEl.hidden = !msg
  erroEl.textContent = msg || ''
  if (msg) okEl.hidden = true
}

function mostrarOk(msg) {
  okEl.hidden = !msg
  okEl.textContent = msg || ''
  if (msg) erroEl.hidden = true
}

function pintar(st) {
  if (!st) return
  portaEl.value = String(st.porta || 4000)
  const rows = [
    ['API', st.rodando ? 'Online' : 'Offline'],
    ['Admin', st.adminOk ? 'Servindo /' : 'Ausente'],
    ['Client (usuário)', st.usuarioOk ? 'Servindo /usuario' : 'Ausente'],
    ['Porta', st.porta],
    ['Admin URL', st.urls?.admin || '—'],
    ['Client URL', st.urls?.usuario || '—'],
  ]
  meta.innerHTML = rows
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
    .join('')

  const ips = st.ips || []
  ipsEl.innerHTML = ips.length
    ? ips
        .map(
          (ip) =>
            `<li><code>http://${esc(ip)}:${st.porta}/</code> admin · <code>http://${esc(ip)}:${st.porta}/usuario/</code> client</li>`,
        )
        .join('')
    : '<li>Sem IP de LAN</li>'

  urlsHint.textContent = st.usuarioOk
    ? 'Os dois fronts sobem juntos nesta porta. Mude a porta e clique Aplicar agora.'
    : 'Build do front usuário ausente — rode npm run build no Server.'
}

async function refresh() {
  const st = await window.noghServer.status()
  pintar(st)
}

document.getElementById('btnPorta').addEventListener('click', () => {
  void (async () => {
    mostrarErro('')
    mostrarOk('')
    const n = Number(portaEl.value)
    const r = await window.noghServer.setPorta(n)
    if (!r?.ok) {
      mostrarErro(r?.erro || 'Falha ao alterar porta')
      return
    }
    pintar(r)
    mostrarOk(`Porta ${r.porta} aplicada. Admin e Client atualizados.`)
  })()
})

document.getElementById('btnAdmin').addEventListener('click', () => {
  void window.noghServer.abrir('admin')
})
document.getElementById('btnUsuario').addEventListener('click', () => {
  void window.noghServer.abrir('usuario')
})
document.getElementById('btnExtUsuario').addEventListener('click', () => {
  void window.noghServer.abrir('usuario-externo')
})
document.getElementById('btnVoltar').addEventListener('click', () => {
  void window.noghServer.abrir('admin')
})

window.noghServer.onStatus(pintar)
void refresh()
