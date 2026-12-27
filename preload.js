// The only bridge between the page and the computer.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('nudDesktop', {
  startupFiles: () => ipcRenderer.invoke('startup-files'),
  stageLight: files => ipcRenderer.invoke('stage-light', files.map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  step: t => ipcRenderer.send('step', t),
  beside: files => ipcRenderer.invoke('beside', files.map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  folderOf: file => (webUtils.getPathForFile(file) || '').split(/[\\/]/).slice(-2, -1)[0] || '',
  saveExport: (folder, files) => ipcRenderer.invoke('export', { folder, files }),
  graphicsFailed: () => ipcRenderer.send('graphics-failed'),
  onFiles: fn => ipcRenderer.on('open-files', (_e, f) => fn(f)),
  onCommand: fn => ipcRenderer.on('command', (_e, c) => fn(c))
});
