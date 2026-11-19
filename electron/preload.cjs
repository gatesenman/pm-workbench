const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { isElectron: true, platform: process.platform, win: (a) => ipcRenderer.send('win', a),
  saveFile: (n, c) => ipcRenderer.invoke('saveFile', n, c), printPdf: (n, h) => ipcRenderer.invoke('printPdf', n, h), dataDir: () => ipcRenderer.invoke('dataDir'),
  keySet: (k) => ipcRenderer.invoke('key:set', k), keyClear: () => ipcRenderer.invoke('key:clear'), llmTest: (r) => ipcRenderer.invoke('llm:test', r), llmCancel: (id) => ipcRenderer.send('llm:cancel', id),
  llmStream: (id, req, onDelta) => { const h = (_e, m) => { if (m.id === id) onDelta(m.d); }; ipcRenderer.on('llm:delta', h); return ipcRenderer.invoke('llm:start', id, req).finally(() => ipcRenderer.removeListener('llm:delta', h)); } });
