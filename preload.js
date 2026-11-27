// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserAPI', {
  createTab: (url) => ipcRenderer.invoke('create-tab', url),
  switchTab: (id) => ipcRenderer.invoke('switch-tab', id),
  closeTab: (id) => ipcRenderer.invoke('close-tab', id),
  navigate: (url) => ipcRenderer.invoke('navigate', url),
  goBack: () => ipcRenderer.invoke('go-back'),
  goForward: () => ipcRenderer.invoke('go-forward'),
  reload: () => ipcRenderer.invoke('reload'),
  getTabs: () => ipcRenderer.invoke('get-tabs'),

  onTabsUpdated: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('tabs-updated', handler);
    return () => ipcRenderer.removeListener('tabs-updated', handler);
  },

  onUrlChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('url-changed', handler);
    return () => ipcRenderer.removeListener('url-changed', handler);
  }
});