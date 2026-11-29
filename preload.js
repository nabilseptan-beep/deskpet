const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('petHost', {
  onUpdate: (fn) => ipcRenderer.on('pet', (_e, data) => fn(data)),
  onProbe: (fn) => ipcRenderer.on('pet:probe', (_e, x, y) => fn(x, y)),
  ignoreMouse: (ignore) => ipcRenderer.send('pet:ignore', ignore),
  click: () => ipcRenderer.send('pet:click'),
  menu: () => ipcRenderer.send('pet:menu'),
  ready: () => ipcRenderer.send('pet:ready'),
  model: (id) => ipcRenderer.invoke('pet:model', id),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: (dx, dy) => ipcRenderer.send('pet:drag-move', dx, dy),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  poke: (kind) => ipcRenderer.send('pet:poke', kind),
  dropped: (files) => ipcRenderer.send('pet:drop', files.map((file) => webUtils.getPathForFile(file)).filter(Boolean)),
});
