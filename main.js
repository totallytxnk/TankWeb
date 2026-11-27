// main.js
const { app, BaseWindow, WebContentsView, ipcMain } = require('electron');
const path = require('path');

const SIDEBAR_WIDTH = 240;
const TOOLBAR_HEIGHT = 48;

let mainWindow = null;
let shellView = null;
const tabs = new Map(); // id -> { view: WebContentsView, title: string, url: string }
let activeTabId = null;
let nextTabId = 1;

function getContentBounds() {
  if (!mainWindow) return { x: SIDEBAR_WIDTH, y: TOOLBAR_HEIGHT, width: 800, height: 600 };
  const [width, height] = mainWindow.getContentSize();
  return {
    x: SIDEBAR_WIDTH,
    y: TOOLBAR_HEIGHT,
    width: Math.max(0, width - SIDEBAR_WIDTH),
    height: Math.max(0, height - TOOLBAR_HEIGHT)
  };
}

function layoutViews() {
  if (!mainWindow || !shellView) return;
  const [width, height] = mainWindow.getContentSize();

  shellView.setBounds({ x: 0, y: 0, width, height });

  const contentBounds = getContentBounds();
  for (const [id, tab] of tabs) {
    if (id === activeTabId) {
      tab.view.setBounds(contentBounds);
      tab.view.setVisible(true);
    } else {
      tab.view.setVisible(false);
    }
  }
}

function sendTabsState() {
  if (!shellView || shellView.webContents.isDestroyed()) return;
  const list = [];
  for (const [id, tab] of tabs) {
    list.push({
      id,
      title: tab.title || 'New Tab',
      url: tab.url || 'about:blank',
      active: id === activeTabId
    });
  }
  shellView.webContents.send('tabs-updated', { tabs: list, activeTabId });
}

function createTab(url = 'https://example.com') {
  const id = nextTabId++;
  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  view.webContents.on('page-title-updated', (event, title) => {
    const tab = tabs.get(id);
    if (tab) {
      tab.title = title || 'New Tab';
      sendTabsState();
    }
  });

  view.webContents.on('did-navigate', (event, navigatedUrl) => {
    const tab = tabs.get(id);
    if (tab) {
      tab.url = navigatedUrl;
      if (id === activeTabId) {
        shellView.webContents.send('url-changed', { url: navigatedUrl });
      }
      sendTabsState();
    }
  });

  view.webContents.on('did-navigate-in-page', (event, navigatedUrl) => {
    const tab = tabs.get(id);
    if (tab) {
      tab.url = navigatedUrl;
      if (id === activeTabId) {
        shellView.webContents.send('url-changed', { url: navigatedUrl });
      }
      sendTabsState();
    }
  });

  view.webContents.on('did-finish-load', () => {
    const tab = tabs.get(id);
    if (tab && id === activeTabId) {
      shellView.webContents.send('url-changed', { url: tab.url });
    }
  });

  tabs.set(id, {
    view,
    title: 'New Tab',
    url: url
  });

  mainWindow.contentView.addChildView(view);
  view.webContents.loadURL(url);

  switchTab(id);
  return id;
}

function switchTab(id) {
  if (!tabs.has(id)) return;
  activeTabId = id;
  layoutViews();

  const tab = tabs.get(id);
  mainWindow.contentView.addChildView(tab.view);

  const currentUrl = tab.url || 'about:blank';
  shellView.webContents.send('url-changed', { url: currentUrl });
  sendTabsState();
}

function closeTab(id) {
  if (!tabs.has(id)) return;
  const tab = tabs.get(id);
  mainWindow.contentView.removeChildView(tab.view);
  if (!tab.view.webContents.isDestroyed()) {
    tab.view.webContents.close();
  }
  tabs.delete(id);

  if (activeTabId === id) {
    activeTabId = null;
    const remaining = [...tabs.keys()];
    if (remaining.length > 0) {
      switchTab(remaining[remaining.length - 1]);
    } else {
      createTab();
    }
  } else {
    sendTabsState();
  }
}

function createWindow() {
  mainWindow = new BaseWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: '#1a1a1a',
    show: false
  });

  shellView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.contentView.addChildView(shellView);
  shellView.webContents.loadFile(path.join(__dirname, 'shell.html'));

  mainWindow.on('resize', () => {
    layoutViews();
  });

  mainWindow.on('closed', () => {
    for (const [, tab] of tabs) {
      if (!tab.view.webContents.isDestroyed()) {
        tab.view.webContents.close();
      }
    }
    tabs.clear();
    if (shellView && !shellView.webContents.isDestroyed()) {
      shellView.webContents.close();
    }
    shellView = null;
    mainWindow = null;
  });

  shellView.webContents.on('did-finish-load', () => {
    layoutViews();
    createTab('https://example.com');
    mainWindow.show();
  });

  ipcMain.handle('create-tab', (event, url) => {
    return createTab(url || 'https://example.com');
  });

  ipcMain.handle('switch-tab', (event, id) => {
    switchTab(id);
  });

  ipcMain.handle('close-tab', (event, id) => {
    closeTab(id);
  });

  ipcMain.handle('navigate', (event, rawUrl) => {
    if (!activeTabId || !tabs.has(activeTabId)) return;
    let url = (rawUrl || '').trim();
    if (!url) return;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) {
      url = 'https://' + url;
    }
    const tab = tabs.get(activeTabId);
    tab.view.webContents.loadURL(url);
  });

  ipcMain.handle('go-back', () => {
    if (!activeTabId || !tabs.has(activeTabId)) return;
    const wc = tabs.get(activeTabId).view.webContents;
    if (wc.canGoBack()) wc.goBack();
  });

  ipcMain.handle('go-forward', () => {
    if (!activeTabId || !tabs.has(activeTabId)) return;
    const wc = tabs.get(activeTabId).view.webContents;
    if (wc.canGoForward()) wc.goForward();
  });

  ipcMain.handle('reload', () => {
    if (!activeTabId || !tabs.has(activeTabId)) return;
    tabs.get(activeTabId).view.webContents.reload();
  });

  ipcMain.handle('get-tabs', () => {
    const list = [];
    for (const [id, tab] of tabs) {
      list.push({
        id,
        title: tab.title || 'New Tab',
        url: tab.url || 'about:blank',
        active: id === activeTabId
      });
    }
    return { tabs: list, activeTabId };
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BaseWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});