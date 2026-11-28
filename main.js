const { app, BaseWindow, WebContentsView, ipcMain, nativeTheme, globalShortcut, clipboard } = require('electron');
const path = require('path');

nativeTheme.themeSource = 'dark';

const SIDEBAR_WIDTH = 240;
const TABBAR_HEIGHT = 36;
const TOOLBAR_HEIGHT = 40;

let mainWindow = null;
let shellView = null;

const tabs = new Map();
let tabOrder = [];
let activeTabId = null;
let nextTabId = 1;
let recentlyClosed = [];
let sidebarVisible = false;
let adaptiveColorEnabled = true;

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'utm_cid', 'utm_reader', 'utm_name', 'utm_social', 'utm_social-type',
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid', 'li_fat_id',
  'igshid', 'igsh', 'si', 'mc_cid', 'mc_eid', 'mkt_tok',
  'ref_src', 'ref_url', 'ref', '_hsenc', '_hsmi', 'spm', 'scm',
  'yclid', 'ymclid', 'zb_source', 'zb_campaign', 'zanpid',
  'pk_campaign', 'pk_kwd', 'pk_source', 'mtm_campaign', 'mtm_source',
  'hsa_cam', 'hsa_grp', 'hsa_mt', 'hsa_src', 'hsa_ad', 'hsa_acc', 'hsa_net', 'hsa_kw', 'hsa_tgt', 'hsa_ver'
]);

function getSidebarWidth() {
  return sidebarVisible ? SIDEBAR_WIDTH : 0;
}
function getTopChromeHeight() {
  return TABBAR_HEIGHT + TOOLBAR_HEIGHT;
}
function getContentBounds() {
  if (!mainWindow) return { x: 0, y: getTopChromeHeight(), width: 1200, height: 700 };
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
  const list = tabOrder.filter(id => tabs.has(id)).map(id => {
    const t = tabs.get(id);
    return {
      id,
      title: t.title || 'New Tab',
      url: t.url || 'about:blank',
      favicon: t.favicon || null,
      loading: !!t.loading,
      active: id === activeTabId,
      color: t.color || null
    };
  });
  shellView.webContents.send('tabs-updated', {
    tabs: list,
    activeTabId,
    sidebarVisible,
    adaptiveColorEnabled,
    isMaximized: mainWindow ? mainWindow.isMaximized() : false
  });
}

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function averageBitmap(bitmap, width, height) {
  let r = 0, g = 0, b = 0, count = 0;
  const stride = width * 4;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = y * stride + x * 4;
      b += bitmap[i];
      g += bitmap[i + 1];
      r += bitmap[i + 2];
      count++;
    }
  }
  if (count === 0) return null;
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count)
  };
}

function parseCssColor(str) {
  if (!str || typeof str !== 'string') return null;
  str = str.trim();
  let m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3] };
  if (str[0] === '#') {
    let hex = str.slice(1);
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16)
      };
    }
  }
  return null;
}

async function extractPageColor(view) {
  try {
    const meta = await view.webContents.executeJavaScript(`
      (() => {
        const t = document.querySelector('meta[name="theme-color"]');
        if (t && t.content && t.content.trim() && t.content !== 'transparent') return t.content.trim();
        const m = document.querySelector('meta[name="msapplication-TileColor"]');
        if (m && m.content && m.content.trim()) return m.content.trim();
        return null;
      })()
    `);
    if (meta) {
      const rgb = parseCssColor(meta);
      if (rgb) {
        const lum = luminance(rgb.r, rgb.g, rgb.b);
        return {
          bg: `rgb(${rgb.r},${rgb.g},${rgb.b})`,
          isLight: lum > 155,
          r: rgb.r, g: rgb.g, b: rgb.b
        };
      }
    }
  } catch (_) {}

  try {
    const bounds = view.getBounds();
    const sampleW = Math.max(100, bounds.width || 800);
    const sampleH = 16;

    await new Promise(r => setTimeout(r, 260));

    const image = await view.webContents.capturePage({
      x: 0,
      y: 0,
      width: sampleW,
      height: sampleH
    });

    if (image && !image.isEmpty()) {
      const bitmap = image.toBitmap();
      const size = image.getSize();
      const avg = averageBitmap(bitmap, size.width, size.height);
      if (avg) {
        const lum = luminance(avg.r, avg.g, avg.b);
        return {
          bg: `rgb(${avg.r},${avg.g},${avg.b})`,
          isLight: lum > 155,
          r: avg.r, g: avg.g, b: avg.b
        };
      }
    }
  } catch (_) {}

  return null;
}

async function updateTabColor(id) {
  const tab = tabs.get(id);
  if (!tab || tab.view.webContents.isDestroyed()) return;

  const color = await extractPageColor(tab.view);
  tab.color = color;

  if (id === activeTabId && adaptiveColorEnabled) {
    shellView.webContents.send('page-color', { color, tabId: id });
  }
  sendTabsState();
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

  const tab = {
    view,
    title: 'New Tab',
    url,
    favicon: null,
    loading: true,
    color: null
  };
  tabs.set(id, tab);
  tabOrder.push(id);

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
    if (id === activeTabId) shellView.webContents.send('loading-changed', { loading: true });
    sendTabsState();
  });

  view.webContents.on('did-stop-loading', () => {
    tab.loading = false;
    if (id === activeTabId) shellView.webContents.send('loading-changed', { loading: false });
    sendTabsState();
  });

  view.webContents.on('did-navigate', (_e, navigatedUrl) => {
    tab.url = navigatedUrl;
    if (id === activeTabId) shellView.webContents.send('url-changed', { url: navigatedUrl });
    sendTabsState();
  });

  view.webContents.on('did-navigate-in-page', (_e, navigatedUrl) => {
    tab.url = navigatedUrl;
    if (id === activeTabId) shellView.webContents.send('url-changed', { url: navigatedUrl });
    updateTabColor(id);
  });

  view.webContents.on('did-finish-load', () => {
    tab.loading = false;
    if (id === activeTabId) {
      shellView.webContents.send('url-changed', { url: tab.url });
      shellView.webContents.send('loading-changed', { loading: false });
    }
    updateTabColor(id);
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

  if (adaptiveColorEnabled) {
    shellView.webContents.send('page-color', { color: tab.color, tabId: id });
  } else {
    shellView.webContents.send('page-color', { color: null, tabId: id });
  }
  sendTabsState();
}

function closeTab(id) {
  if (!tabs.has(id)) return;
  const tab = tabs.get(id);
  recentlyClosed.unshift({ title: tab.title, url: tab.url, favicon: tab.favicon });
  if (recentlyClosed.length > 20) recentlyClosed.length = 20;

  mainWindow.contentView.removeChildView(tab.view);
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
  tabs.delete(id);
  tabOrder = tabOrder.filter(tid => tid !== id);

  if (activeTabId === id) {
    activeTabId = null;
    if (tabOrder.length > 0) switchTab(tabOrder[tabOrder.length - 1]);
    else createTab();
  } else {
    sendTabsState();
  }
}

function reorderTabs(fromId, toId) {
  const fromIdx = tabOrder.indexOf(fromId);
  const toIdx = tabOrder.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
  tabOrder.splice(fromIdx, 1);
  tabOrder.splice(toIdx, 0, fromId);
  sendTabsState();
}

function cleanUrl(raw) {
  try {
    const u = new URL(raw);
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) {
        u.searchParams.delete(key);
      }
    }
    let cleaned = u.origin + u.pathname;
    const search = u.searchParams.toString();
    if (search) cleaned += '?' + search;
    if (u.hash) cleaned += u.hash;
    return cleaned;
  } catch {
    return raw;
  }
}

function createWindow() {
  mainWindow = new BaseWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#000000',
    show: false,
    frame: false,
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

  mainWindow.on('resize', () => { layoutViews(); sendTabsState(); });
  mainWindow.on('maximize', () => sendTabsState());
  mainWindow.on('unmaximize', () => sendTabsState());

  mainWindow.on('closed', () => {
    for (const [, tab] of tabs) {
      if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
    }
    tabs.clear();
    tabOrder = [];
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

  ipcMain.handle('create-tab', (_e, url) => createTab(url || 'https://example.com'));
  ipcMain.handle('switch-tab', (_e, id) => switchTab(id));
  ipcMain.handle('close-tab', (_e, id) => closeTab(id));
  ipcMain.handle('reorder-tabs', (_e, fromId, toId) => reorderTabs(fromId, toId));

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
    const list = tabOrder.filter(id => tabs.has(id)).map(id => {
      const t = tabs.get(id);
      return {
        id,
        title: t.title || 'New Tab',
        url: t.url || 'about:blank',
        favicon: t.favicon || null,
        loading: !!t.loading,
        active: id === activeTabId,
        color: t.color || null
      };
    });
    return {
      tabs: list,
      activeTabId,
      sidebarVisible,
      adaptiveColorEnabled,
      isMaximized: mainWindow ? mainWindow.isMaximized() : false
    };
  });

  ipcMain.handle('toggle-sidebar', () => {
    sidebarVisible = !sidebarVisible;
    layoutViews();
    sendTabsState();
  });

  ipcMain.handle('toggle-adaptive-color', () => {
    adaptiveColorEnabled = !adaptiveColorEnabled;
    if (adaptiveColorEnabled && activeTabId && tabs.has(activeTabId)) {
      shellView.webContents.send('page-color', {
        color: tabs.get(activeTabId).color,
        tabId: activeTabId
      });
    } else {
      shellView.webContents.send('page-color', { color: null, tabId: null });
    }
    sendTabsState();
    return adaptiveColorEnabled;
  });

  ipcMain.handle('copy-clean-url', () => {
    if (!activeTabId || !tabs.has(activeTabId)) return null;
    const cleaned = cleanUrl(tabs.get(activeTabId).url || '');
    clipboard.writeText(cleaned);
    return cleaned;
  });

  ipcMain.handle('window-minimize', () => mainWindow?.minimize());
  ipcMain.handle('window-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.handle('window-close', () => mainWindow?.close());
}

function registerShortcuts() {
  const ok = (acc, fn) => { try { globalShortcut.register(acc, fn); } catch (_) {} };
  ok('CommandOrControl+T', () => createTab());
  ok('CommandOrControl+W', () => { if (activeTabId) closeTab(activeTabId); });
  ok('CommandOrControl+R', () => {
    if (activeTabId) tabs.get(activeTabId).view.webContents.reload();
  });
  ok('CommandOrControl+L', () => shellView.webContents.send('focus-url'));
  ok('CommandOrControl+Shift+C', () => shellView.webContents.send('trigger-clean-copy'));
  ok('CommandOrControl+Tab', () => {
    if (tabOrder.length < 2) return;
    const idx = tabOrder.indexOf(activeTabId);
    switchTab(tabOrder[(idx + 1) % tabOrder.length]);
  });
  ok('CommandOrControl+Shift+Tab', () => {
    if (tabOrder.length < 2) return;
    const idx = tabOrder.indexOf(activeTabId);
    switchTab(tabOrder[(idx - 1 + tabOrder.length) % tabOrder.length]);
  });
  ok('CommandOrControl+Shift+B', () => {
    sidebarVisible = !sidebarVisible;
    layoutViews();
    sendTabsState();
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
app.on('will-quit', () => globalShortcut.unregisterAll());