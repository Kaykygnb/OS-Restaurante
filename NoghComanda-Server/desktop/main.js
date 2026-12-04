const {
  app,
  BrowserWindow,
  Menu,
  shell,
  Tray,
  nativeImage,
  ipcMain,
} = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { fork } = require('node:child_process')

const PORTA_PADRAO = 4000

/** @type {BrowserWindow | null} */
let win = null
/** @type {import('child_process').ChildProcess | null} */
let apiProc = null
/** @type {Tray | null} */
let tray = null

/** @type {'admin' | 'usuario' | 'config'} */
let vista = 'admin'
let porta = PORTA_PADRAO

function iconPath(...names) {
  for (const n of names) {
    const p = path.join(__dirname, 'assets', n)
    if (fs.existsSync(p)) return p
  }
  return null
}

function adminUrl() {
  return `http://127.0.0.1:${porta}/`
}

function usuarioUrl() {
  const api = encodeURIComponent(`http://127.0.0.1:${porta}/api`)
  return `http://127.0.0.1:${porta}/usuario/?api=${api}`
}

function ipsLan() {
  const nets = os.networkInterfaces()
  const out = []
  for (const list of Object.values(nets)) {
    if (!list) continue
    for (const n of list) {
      if (n.family === 'IPv4' && !n.internal) out.push(n.address)
    }
  }
  return out
}

function caminhosApi() {
  if (app.isPackaged) {
    const root = process.resourcesPath
    return {
      apiDir: path.join(root, 'api'),
      entry: path.join(root, 'api', 'server.js'),
      adminDist: path.join(root, 'admin-dist'),
      usuarioDist: path.join(root, 'usuario-dist'),
      publicDir: path.join(root, 'api', 'public'),
    }
  }
  const root = path.join(__dirname, '..')
  return {
    apiDir: path.join(root, 'server'),
    entry: path.join(root, 'server', 'server.js'),
    adminDist: path.join(root, 'administrativo', 'dist'),
    usuarioDist: path.join(root, 'usuario', 'dist'),
    publicDir: path.join(root, 'server', 'public'),
  }
}

function garantirDists() {
  const c = caminhosApi()
  const adminOk = fs.existsSync(path.join(c.adminDist, 'index.html'))
  const usuarioOk = fs.existsSync(path.join(c.usuarioDist, 'index.html'))
  if (!adminOk || !usuarioOk) {
    const faltando = [
      !adminOk ? 'administrativo/dist' : null,
      !usuarioOk ? 'usuario/dist' : null,
    ]
      .filter(Boolean)
      .join(' e ')
    throw new Error(
      `Build ausente (${faltando}). Na pasta NoghComanda-Server rode: npm run build`,
    )
  }
  return { adminOk, usuarioOk }
}

function dbFile() {
  const dir = app.getPath('userData')
  fs.mkdirSync(dir, { recursive: true })
  return path.join(dir, 'nogh.db')
}

function dbUrl() {
  const file = dbFile()
  if (!fs.existsSync(file)) {
    const seed = path.join(caminhosApi().apiDir, 'prisma', 'dev.db')
    if (fs.existsSync(seed)) fs.copyFileSync(seed, file)
  }
  return `file:${file.replace(/\\/g, '/')}`
}

function envFilePath() {
  return path.join(app.getPath('userData'), 'server.env')
}

function garantirEnvConta(apiDir) {
  const dest = envFilePath()
  if (!fs.existsSync(dest)) {
    const origem = path.join(apiDir, '.env')
    if (fs.existsSync(origem)) fs.copyFileSync(origem, dest)
    else {
      fs.writeFileSync(
        dest,
        ['PORT=4000', 'CONTA_EMAIL=admin@local', 'CONTA_SENHA=123456', ''].join(
          '\n',
        ),
        'utf8',
      )
    }
  }
  return dest
}

function lerPortaSalva() {
  try {
    const texto = fs.readFileSync(envFilePath(), 'utf8')
    const m = texto.match(/^PORT=(\d+)/m)
    if (m) {
      const n = Number(m[1])
      if (Number.isInteger(n) && n > 0 && n !== 6666) return n
    }
  } catch {
    /* ignore */
  }
  return PORTA_PADRAO
}

function gravarPortaEnv(p) {
  const dest = envFilePath()
  let texto = ''
  try {
    texto = fs.readFileSync(dest, 'utf8')
  } catch {
    texto = ''
  }
  if (/^PORT=/m.test(texto)) texto = texto.replace(/^PORT=.*$/m, `PORT=${p}`)
  else texto = `${texto.trimEnd()}${texto.trim() ? '\n' : ''}PORT=${p}\n`
  fs.writeFileSync(dest, texto, 'utf8')
}

function envApi(p) {
  const c = caminhosApi()
  const envFile = garantirEnvConta(c.apiDir)
  return {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    PORT: String(p),
    DATABASE_URL: dbUrl(),
    DOTENV_CONFIG_PATH: envFile,
    NOGH_ADMIN_DIST: c.adminDist,
    NOGH_USUARIO_DIST: c.usuarioDist,
    NOGH_PUBLIC_DIR: c.publicDir,
  }
}

function migrarDb(p) {
  const c = caminhosApi()
  const prismaCli = path.join(
    c.apiDir,
    'node_modules',
    'prisma',
    'build',
    'index.js',
  )
  if (!fs.existsSync(prismaCli)) return Promise.resolve()
  return new Promise((resolve) => {
    const child = fork(prismaCli, ['migrate', 'deploy'], {
      cwd: c.apiDir,
      env: envApi(p),
      stdio: 'ignore',
    })
    child.on('exit', () => resolve())
    setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* ignore */
      }
      resolve()
    }, 20000)
  })
}

function pararApi() {
  if (!apiProc) return
  try {
    apiProc.kill()
  } catch {
    /* ignore */
  }
  apiProc = null
}

async function checarUrl(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) })
    return res.ok || (res.status > 0 && res.status < 500)
  } catch {
    return false
  }
}

async function checarHealth() {
  return checarUrl(`http://127.0.0.1:${porta}/api/health`)
}

async function aguardarHealth(tentativas = 40) {
  for (let i = 0; i < tentativas; i++) {
    if (await checarHealth()) return true
    await new Promise((r) => setTimeout(r, 300))
  }
  return false
}

async function statusCompleto() {
  const dists = (() => {
    try {
      return garantirDists()
    } catch {
      return { adminOk: false, usuarioOk: false }
    }
  })()
  const rodando = Boolean(apiProc) && (await checarHealth())
  const adminOk =
    rodando && dists.adminOk && (await checarUrl(adminUrl()))
  const usuarioOk =
    rodando &&
    dists.usuarioOk &&
    (await checarUrl(`http://127.0.0.1:${porta}/usuario/`))
  return {
    ok: true,
    rodando,
    porta,
    vista,
    adminOk,
    usuarioOk,
    ips: ipsLan(),
    urls: {
      admin: adminUrl(),
      usuario: usuarioUrl(),
      api: `http://127.0.0.1:${porta}/api`,
    },
  }
}

function broadcast() {
  void statusCompleto().then((st) => {
    if (win && !win.isDestroyed()) win.webContents.send('cfg:status', st)
  })
}

async function iniciarApi(p = PORTA_PADRAO) {
  garantirDists()
  if (apiProc) pararApi()
  const c = caminhosApi()
  if (!fs.existsSync(c.entry)) throw new Error(`API não encontrada: ${c.entry}`)

  porta = Number(p) || PORTA_PADRAO
  gravarPortaEnv(porta)
  await migrarDb(porta)

  await new Promise((resolve, reject) => {
    apiProc = fork(c.entry, [], {
      cwd: c.apiDir,
      env: envApi(porta),
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    })

    let done = false
    const ok = () => {
      if (!done) {
        done = true
        resolve()
      }
    }
    const fail = (msg) => {
      if (!done) {
        done = true
        reject(new Error(msg))
      }
    }

    apiProc.stdout?.on('data', (buf) => {
      if (String(buf).includes('Servidor rodando')) ok()
    })
    apiProc.stderr?.on('data', (buf) => console.error('[api]', String(buf)))
    apiProc.on('exit', (code) => {
      apiProc = null
      fail(`API encerrou (código ${code})`)
      broadcast()
    })
    setTimeout(() => {
      void checarHealth().then((h) => {
        if (h) ok()
      })
    }, 2500)
  })

  if (!(await aguardarHealth())) {
    throw new Error('API não respondeu no /api/health')
  }

  // Confirma os dois fronts
  const adminOk = await checarUrl(adminUrl())
  const usuarioOk = await checarUrl(`http://127.0.0.1:${porta}/usuario/`)
  if (!adminOk || !usuarioOk) {
    throw new Error(
      `API no ar, mas fronts incompletos (admin=${adminOk}, usuario=${usuarioOk}). Rode npm run build.`,
    )
  }
}

function criarJanela() {
  const icon = iconPath('icon.png', 'icon.ico')
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Nogh Comanda Server',
    backgroundColor: '#0f1719',
    icon: icon || undefined,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(
        `<!doctype html><html><body style="margin:0;background:#0f1719;color:#8aa0a8;font:15px Segoe UI,sans-serif;display:grid;place-items:center;height:100vh"><div>Iniciando API + admin + client…</div></body></html>`,
      ),
  )
  win.on('closed', () => {
    win = null
  })
}

async function abrirAdmin() {
  if (!win || win.isDestroyed()) criarJanela()
  vista = 'admin'
  await win.loadURL(adminUrl())
  win.setTitle('Nogh Comanda · Administrativo')
  broadcast()
}

async function abrirUsuario() {
  if (!win || win.isDestroyed()) criarJanela()
  vista = 'usuario'
  await win.loadURL(usuarioUrl())
  win.setTitle('Nogh Comanda · Client (usuário)')
  broadcast()
}

async function abrirConfig() {
  if (!win || win.isDestroyed()) criarJanela()
  vista = 'config'
  await win.loadFile(path.join(__dirname, 'config.html'))
  win.setTitle('Nogh Comanda · Configurações')
  broadcast()
}

function montarMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Server',
        submenu: [
          {
            label: 'Configurações da janela…',
            accelerator: 'CmdOrCtrl+,',
            click: () => {
              void abrirConfig()
            },
          },
          { type: 'separator' },
          {
            label: 'Ver Administrativo',
            accelerator: 'CmdOrCtrl+1',
            click: () => {
              void abrirAdmin()
            },
          },
          {
            label: 'Ver Client (usuário)',
            accelerator: 'CmdOrCtrl+2',
            click: () => {
              void abrirUsuario()
            },
          },
          {
            label: 'Client no navegador',
            click: () => void shell.openExternal(usuarioUrl()),
          },
          { type: 'separator' },
          { role: 'quit', label: 'Sair' },
        ],
      },
      {
        label: 'Exibir',
        submenu: [
          { role: 'reload', label: 'Recarregar' },
          { role: 'toggleDevTools', label: 'DevTools' },
          { type: 'separator' },
          { role: 'togglefullscreen', label: 'Tela cheia' },
        ],
      },
    ]),
  )
}

function montarTray() {
  const ico = iconPath('icon.png', 'icon.ico')
  if (!ico) return
  const img = nativeImage.createFromPath(ico)
  tray = new Tray(img.isEmpty() ? ico : img)
  tray.setToolTip('Nogh Comanda Server')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Admin',
        click: () => {
          if (win) win.show()
          void abrirAdmin()
        },
      },
      {
        label: 'Client (usuário)',
        click: () => {
          if (win) win.show()
          void abrirUsuario()
        },
      },
      {
        label: 'Configurações…',
        click: () => {
          if (win) win.show()
          void abrirConfig()
        },
      },
      { type: 'separator' },
      { label: 'Sair', click: () => app.quit() },
    ]),
  )
  tray.on('double-click', () => {
    if (win) win.show()
    else void abrirAdmin()
  })
}

ipcMain.handle('cfg:status', () => statusCompleto())

ipcMain.handle('cfg:set-porta', async (_e, raw) => {
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > 65535 || n === 6666) {
    return { ok: false, erro: 'Porta inválida (1–65535, não 6666)' }
  }
  try {
    await iniciarApi(n)
    if (vista === 'usuario') await abrirUsuario()
    else if (vista === 'config') {
      broadcast()
      return statusCompleto()
    } else await abrirAdmin()
    const st = await statusCompleto()
    return { ...st, ok: true }
  } catch (err) {
    return {
      ok: false,
      erro: err instanceof Error ? err.message : String(err),
      ...(await statusCompleto()),
    }
  }
})

ipcMain.handle('cfg:abrir', async (_e, qual) => {
  if (qual === 'usuario') await abrirUsuario()
  else if (qual === 'config') await abrirConfig()
  else if (qual === 'usuario-externo') await shell.openExternal(usuarioUrl())
  else await abrirAdmin()
  return statusCompleto()
})

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('br.noghcomanda.server')
  }
  montarMenu()
  montarTray()
  criarJanela()
  porta = lerPortaSalva()
  try {
    await iniciarApi(porta)
    await abrirAdmin()
  } catch (err) {
    console.error('Falha ao iniciar:', err)
    const msg = err instanceof Error ? err.message : String(err)
    if (win && !win.isDestroyed()) {
      await win.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            `<!doctype html><html><body style="margin:0;background:#0f1719;color:#ff6b6b;font:15px Segoe UI,sans-serif;display:grid;place-items:center;height:100vh;padding:24px;text-align:center">
            <div><strong>Não foi possível iniciar</strong><p style="color:#8aa0a8">${msg.replace(/</g, '&lt;')}</p>
            <p style="color:#8aa0a8">Menu Server → Configurações da janela</p></div></body></html>`,
          ),
      )
    }
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void abrirAdmin()
  })
})

app.on('before-quit', () => {
  pararApi()
})

app.on('window-all-closed', () => {
  pararApi()
  if (process.platform !== 'darwin') app.quit()
})
