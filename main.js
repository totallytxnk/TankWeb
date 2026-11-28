// main.js
const { app, BaseWindow, WebContentsView, ipcMain, nativeTheme, globalShortcut } = require('electron');
const path = require('path');

nativeTheme.themeSource = 'dark';

const SIDEBAR_WIDTH = 240;
const SIDEBAR_COLLAPSED = 56;
const TOOLBAR_HEIGHT = 48;
const H_TABBAR_HEIGHT = 40;

let mainWindow = null;
let shellView = null;

const tabs = new Map(); // id -> { view, title, url, favicon, pinned, loading }
let activeTabId = null;
let nextTabId = 1;
let recentlyClosed = [];

let tabOrientation = 'vertical'; // 'vertical' | 'horizontal'
let sidebarCollapsed = false;

function getSidebarWidth() {
  if (tabOrientation === 'horizontal') return 0;
  return sidebarCollapsed ? SIDEBAR_COLLAPSED : SIDEBAR_WIDTH;
}

function getTopChromeHeight() {
  return TOOLBAR_HEIGHT + (tabOrientation === 'horizontal' ? H_TABBAR_HEIGHT : 0);
}

function getContentBounds() {
  if (!mainWindow) {
    return { x: SIDEBAR_WIDTH, y: TOOLBAR_HEIGHT, width: 800, height: 600 };
  }
  const [width, height] = mainWindow.getContentSize();
  const sx = getSidebarWidth();
  const ty = getTopChromeHeight();
  return {
    x: sx,
    y: ty,
    width: Math.max(0, width - sx),
    height: Math.max(0, height - ty)
  };
}

function layoutViews() {
  if (!mainWindow || !shellView) return;
  const [width, height] = mainWindow.getContentSize();
  shellView.setBounds({ x: 0, y: 0, width, height });

  const bounds = getContentBounds();
  for (const [id, tab] of tabs) {
    if (id === activeTabId) {
      tab.view.setBounds(bounds);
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
      favicon: tab.favicon || null,
      pinned: !!tab.pinned,
      loading: !!tab.loading,
      active: id === activeTabId
    });
  }
  shellView.webContents.send('tabs-updated', {
    tabs: list,
    activeTabId,
    orientation: tabOrientation,
    sidebarCollapsed,
    recentlyClosed: recentlyClosed.slice(0, 8)
  });
}

function createTab(url = 'https://example.com', opts = {}) {
  const id = nextTabId++;
  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const tab = {
    view,
    title: 'New Tab',
    url,
    favicon: null,
    pinned: !!opts.pinned,
    loading: true
  };
  tabs.set(id, tab);

  view.webContents.on('page-title-updated', (_e, title) => {
    tab.title = title || 'New Tab';
    sendTabsState();
  });

  view.webContents.on('page-favicon-updated', (_e, favicons) => {
    if (favicons && favicons.length) {
      tab.favicon = favicons[0];
      sendTabsState();
    }
  });

  view.webContents.on('did-start-loading', () => {
    tab.loading = true;
    if (id === activeTabId) {
      shellView.webContents.send('loading-changed', { loading: true });
    }
    sendTabsState();
  });

  view.webContents.on('did-stop-loading', () => {
    tab.loading = false;
    if (id === activeTabId) {
      shellView.webContents.send('loading-changed', { loading: false });
    }
    sendTabsState();
  });

  view.webContents.on('did-navigate', (_e, navigatedUrl) => {
    tab.url = navigatedUrl;
    if (id === activeTabId) {
      shellView.webContents.send('url-changed', { url: navigatedUrl });
    }
    sendTabsState();
  });

  view.webContents.on('did-navigate-in-page', (_e, navigatedUrl) => {
    tab.url = navigatedUrl;
    if (id === activeTabId) {
      shellView.webContents.send('url-changed', { url: navigatedUrl });
    }
    sendTabsState();
  });

  view.webContents.on('did-finish-load', () => {
    tab.loading = false;
    if (id === activeTabId) {
      shellView.webContents.send('url-changed', { url: tab.url });
      shellView.webContents.send('loading-changed', { loading: false });
    }
    sendTabsState();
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
  shellView.webContents.send('url-changed', { url: tab.url || 'about:blank' });
  shellView.webContents.send('loading-changed', { loading: !!tab.loading });
  sendTabsState();
}

function closeTab(id) {
  if (!tabs.has(id)) return;
  const tab = tabs.get(id);

  recentlyClosed.unshift({
    title: tab.title,
    url: tab.url,
    favicon: tab.favicon
  });
  if (recentlyClosed.length > 20) recentlyClosed.length = 20;

  mainWindow.contentView.removeChildView(tab.view);
  if (!tab.view.webContents.isDestroyed()) {
    tab.view.webContents.close();
  }
  tabs.delete(id);

  if (activeTabId === id) {
    activeTabId = null;
    const remaining = [...tabs.keys()];
    if (remaining.length > 0) {
      // Prefer last non-pinned or just last
      switchTab(remaining[remaining.length - 1]);
    } else {
      createTab();
    }
  } else {
    sendTabsState();
  }
}

function togglePin(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  tab.pinned = !tab.pinned;
  sendTabsState();
}

function createWindow() {
  mainWindow = new BaseWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#121212',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'TankWeb_V2.png')
  });

  mainWindow.setMenu(null);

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

  mainWindow.on('resize', () => layoutViews());

  mainWindow.on('closed', () => {
    for (const [, tab] of tabs) {
      if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
    }
    tabs.clear();
    if (shellView && !shellView.webContents.isDestroyed()) shellView.webContents.close();
    shellView = null;
    mainWindow = null;
  });

  shellView.webContents.on('did-finish-load', () => {
    layoutViews();
    createTab('https://example.com');
    mainWindow.show();
    registerShortcuts();
  });

  // ── IPC ──────────────────────────────────────────────
  ipcMain.handle('create-tab', (_e, url) => createTab(url || 'https://example.com'));
  ipcMain.handle('switch-tab', (_e, id) => switchTab(id));
  ipcMain.handle('close-tab', (_e, id) => closeTab(id));
  ipcMain.handle('toggle-pin', (_e, id) => togglePin(id));

  ipcMain.handle('navigate', (_e, rawUrl) => {
    if (!activeTabId || !tabs.has(activeTabId)) return;
    let url = (rawUrl || '').trim();
    if (!url) return;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) url = 'https://' + url;
    tabs.get(activeTabId).view.webContents.loadURL(url);
  });

  ipcMain.handle('go-back', () => {
    if (!activeTabId) return;
    const wc = tabs.get(activeTabId).view.webContents;
    if (wc.canGoBack()) wc.goBack();
  });

  ipcMain.handle('go-forward', () => {
    if (!activeTabId) return;
    const wc = tabs.get(activeTabId).view.webContents;
    if (wc.canGoForward()) wc.goForward();
  });

  ipcMain.handle('reload', () => {
    if (!activeTabId) return;
    tabs.get(activeTabId).view.webContents.reload();
  });

  ipcMain.handle('get-tabs', () => {
    const list = [];
    for (const [id, tab] of tabs) {
      list.push({
        id,
        title: tab.title || 'New Tab',
        url: tab.url || 'about:blank',
        favicon: tab.favicon || null,
        pinned: !!tab.pinned,
        loading: !!tab.loading,
        active: id === activeTabId
      });
    }
    return {
      tabs: list,
      activeTabId,
      orientation: tabOrientation,
      sidebarCollapsed,
      recentlyClosed: recentlyClosed.slice(0, 8)
    };
  });

  ipcMain.handle('set-orientation', (_e, orientation) => {
    if (orientation !== 'vertical' && orientation !== 'horizontal') return;
    tabOrientation = orientation;
    if (tabOrientation === 'horizontal') sidebarCollapsed = false;
    layoutViews();
    sendTabsState();
  });

  ipcMain.handle('toggle-sidebar', () => {
    if (tabOrientation !== 'vertical') return;
    sidebarCollapsed = !sidebarCollapsed;
    layoutViews();
    sendTabsState();
  });

  ipcMain.handle('restore-closed', (_e, index) => {
    const item = recentlyClosed[index];
    if (!item) return;
    recentlyClosed.splice(index, 1);
    createTab(item.url);
  });

  ipcMain.handle('show-toast', (_e, message) => {
    // Shell handles display; this is just a pass-through if needed
  });
}

function registerShortcuts() {
  const ok = (acc, fn) => {
    try { globalShortcut.register(acc, fn); } catch (_) {}
  };

  ok('CommandOrControl+T', () => createTab());
  ok('CommandOrControl+W', () => { if (activeTabId) closeTab(activeTabId); });
  ok('CommandOrControl+R', () => {
    if (activeTabId) tabs.get(activeTabId).view.webContents.reload();
  });
  ok('CommandOrControl+L', () => {
    shellView.webContents.send('focus-url');
  });
  ok('CommandOrControl+Tab', () => {
    const ids = [...tabs.keys()];
    if (ids.length < 2) return;
    const idx = ids.indexOf(activeTabId);
    switchTab(ids[(idx + 1) % ids.length]);
  });
  ok('CommandOrControl+Shift+Tab', () => {
    const ids = [...tabs.keys()];
    if (ids.length < 2) return;
    const idx = ids.indexOf(activeTabId);
    switchTab(ids[(idx - 1 + ids.length) % ids.length]);
  });
  ok('CommandOrControl+Shift+B', () => {
    if (tabOrientation === 'vertical') {
      sidebarCollapsed = !sidebarCollapsed;
      layoutViews();
      sendTabsState();
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BaseWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});