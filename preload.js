// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserAPI', {
  createTab: (url) => ipcRenderer.invoke('create-tab', url),
  switchTab: (id) => ipcRenderer.invoke('switch-tab', id),
  closeTab: (id) => ipcRenderer.invoke('close-tab', id),
  togglePin: (id) => ipcRenderer.invoke('toggle-pin', id),
  navigate: (url) => ipcRenderer.invoke('navigate', url),
  goBack: () => ipcRenderer.invoke('go-back'),
  goForward: () => ipcRenderer.invoke('go-forward'),
  reload: () => ipcRenderer.invoke('reload'),
  getTabs: () => ipcRenderer.invoke('get-tabs'),
  setOrientation: (o) => ipcRenderer.invoke('set-orientation', o),
  toggleSidebar: () => ipcRenderer.invoke('toggle-sidebar'),
  restoreClosed: (index) => ipcRenderer.invoke('restore-closed', index),

  onTabsUpdated: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('tabs-updated', h);
    return () => ipcRenderer.removeListener('tabs-updated', h);
  },
  onUrlChanged: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('url-changed', h);
    return () => ipcRenderer.removeListener('url-changed', h);
  },
  onLoadingChanged: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('loading-changed', h);
    return () => ipcRenderer.removeListener('loading-changed', h);
  },
  onFocusUrl: (cb) => {
    const h = () => cb();
    ipcRenderer.on('focus-url', h);
    return () => ipcRenderer.removeListener('focus-url', h);
  }
});