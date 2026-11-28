const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserAPI', {
  createTab: (url) => ipcRenderer.invoke('create-tab', url),
  switchTab: (id) => ipcRenderer.invoke('switch-tab', id),
  closeTab: (id) => ipcRenderer.invoke('close-tab', id),
  reorderTabs: (fromId, toId) => ipcRenderer.invoke('reorder-tabs', fromId, toId),
  navigate: (url) => ipcRenderer.invoke('navigate', url),
  goBack: () => ipcRenderer.invoke('go-back'),
  goForward: () => ipcRenderer.invoke('go-forward'),
  reload: () => ipcRenderer.invoke('reload'),
  getTabs: () => ipcRenderer.invoke('get-tabs'),
  toggleSidebar: () => ipcRenderer.invoke('toggle-sidebar'),
  toggleAdaptiveColor: () => ipcRenderer.invoke('toggle-adaptive-color'),
  copyCleanUrl: () => ipcRenderer.invoke('copy-clean-url'),

  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),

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
  onPageColor: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('page-color', h);
    return () => ipcRenderer.removeListener('page-color', h);
  },
  onFocusUrl: (cb) => {
    const h = () => cb();
    ipcRenderer.on('focus-url', h);
    return () => ipcRenderer.removeListener('focus-url', h);
  },
  onTriggerCleanCopy: (cb) => {
    const h = () => cb();
    ipcRenderer.on('trigger-clean-copy', h);
    return () => ipcRenderer.removeListener('trigger-clean-copy', h);
  }
});