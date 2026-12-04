const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('noghServer', {
  status: () => ipcRenderer.invoke('cfg:status'),
  setPorta: (porta) => ipcRenderer.invoke('cfg:set-porta', porta),
  abrir: (qual) => ipcRenderer.invoke('cfg:abrir', qual),
  onStatus: (cb) => {
    const h = (_e, data) => cb(data)
    ipcRenderer.on('cfg:status', h)
    return () => ipcRenderer.removeListener('cfg:status', h)
  },
})
