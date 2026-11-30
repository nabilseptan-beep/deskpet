const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('chatHost', {
  onEvent: (fn) => ipcRenderer.on('chat', (_e, ev) => fn(ev)),
  ready: () => ipcRenderer.send('chat:ready'),
  send: (text) => ipcRenderer.send('chat:send', text),
  stop: () => ipcRenderer.send('chat:stop'),
  newChat: () => ipcRenderer.send('chat:new'),
  close: () => ipcRenderer.send('chat:close'),
  permission: (id, allow) => ipcRenderer.send('chat:permission', id, allow),
  listen: () => ipcRenderer.send('voice:listen'),
  listening: (on) => ipcRenderer.send('voice:listening', on),
  heard: (audio) => ipcRenderer.send('voice:heard', audio),
  clapped: () => ipcRenderer.send('voice:clapped'),
  saveKey: (key) => ipcRenderer.invoke('voice:key', key),
  testVoice: () => ipcRenderer.send('voice:test'),
  dropped: (files) => ipcRenderer.send('pet:drop', files.map((file) => webUtils.getPathForFile(file)).filter(Boolean)),
});
