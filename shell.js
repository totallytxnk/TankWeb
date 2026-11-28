const appEl        = document.getElementById('app');
const tabStripEl   = document.getElementById('tab-strip');
const tabListEl    = document.getElementById('tab-list');
const urlInput     = document.getElementById('url-input');
const securityIcon = document.getElementById('security-icon');
const newTabBtn    = document.getElementById('new-tab-btn');
const btnBack      = document.getElementById('btn-back');
const btnForward   = document.getElementById('btn-forward');
const btnReload    = document.getElementById('btn-reload');
const btnSidebar   = document.getElementById('btn-sidebar');
const btnAdaptive  = document.getElementById('btn-adaptive');
const btnCleanCopy = document.getElementById('btn-clean-copy');
const urlForm      = document.getElementById('url-form');
const searchInput  = document.getElementById('search-tabs');
const progressEl   = document.getElementById('progress');
const toastEl      = document.getElementById('toast');

let currentTabs = [];
let filterText = '';
let adaptiveEnabled = true;
let dragFromId = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function svgIcon(paths, size = 14) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  paths.forEach(d => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  });
  return svg;
}

const ICONS = {
  close: ['M18 6 6 18', 'm6 6 12 12'],
  globe: [
    'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',
    'M2 12h20',
    'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'
  ],
  check: ['M20 6 9 17l-5-5']
};

function isSecure(url) {
  return typeof url === 'string' && (url.startsWith('https://') || url.startsWith('about:'));
}

function updateSecurity(url) {
  if (isSecure(url)) {
    securityIcon.classList.remove('insecure');
    securityIcon.title = 'Secure HTTPS Connection';
  } else {
    securityIcon.classList.add('insecure');
    securityIcon.title = 'Connection is not secure';
  }
}

function applyChromeColor(colorData) {
  const root = document.documentElement;

  if (!adaptiveEnabled || !colorData || !colorData.bg) {
    root.style.setProperty('--chrome-bg-adaptive', '#0b0b0d');
    root.style.setProperty('--pill-bg', 'rgba(255,255,255,0.07)');
    root.style.setProperty('--pill-bg-active', 'rgba(255,255,255,0.11)');
    root.style.setProperty('--chrome-border', 'rgba(255,255,255,0.08)');
    root.style.setProperty('--text', '#e4e4e7');
    root.style.setProperty('--text-dim', '#a1a1aa');
    root.style.setProperty('--url-bg', 'rgba(0,0,0,0.35)');
    root.style.setProperty('--secure', '#34d399');
    return;
  }

  const { bg, isLight } = colorData;

  root.style.setProperty('--chrome-bg-adaptive', bg);

  if (isLight) {
    root.style.setProperty('--pill-bg', 'rgba(0,0,0,0.05)');
    root.style.setProperty('--pill-bg-active', 'rgba(0,0,0,0.09)');
    root.style.setProperty('--chrome-border', 'rgba(0,0,0,0.12)');
    root.style.setProperty('--text', '#18181b');
    root.style.setProperty('--text-dim', '#52525b');
    root.style.setProperty('--url-bg', 'rgba(0,0,0,0.06)');
    root.style.setProperty('--secure', '#059669');
  } else {
    root.style.setProperty('--pill-bg', 'rgba(255,255,255,0.07)');
    root.style.setProperty('--pill-bg-active', 'rgba(255,255,255,0.11)');
    root.style.setProperty('--chrome-border', 'rgba(255,255,255,0.10)');
    root.style.setProperty('--text', '#e4e4e7');
    root.style.setProperty('--text-dim', '#a1a1aa');
    root.style.setProperty('--url-bg', 'rgba(0,0,0,0.35)');
    root.style.setProperty('--secure', '#34d399');
  }
}

async function doCleanCopy() {
  const cleaned = await window.browserAPI.copyCleanUrl();
  if (!cleaned) return;

  btnCleanCopy.classList.add('copied');
  const original = btnCleanCopy.innerHTML;
  btnCleanCopy.innerHTML = '';
  btnCleanCopy.appendChild(svgIcon(ICONS.check, 15));
  showToast('Clean link copied');

  setTimeout(() => {
    btnCleanCopy.classList.remove('copied');
    btnCleanCopy.innerHTML = original;
  }, 1600);
}

function createHTab(tab) {
  const el = document.createElement('div');
  el.className = 'htab' + (tab.active ? ' active' : '');
  el.dataset.id = tab.id;
  el.draggable = true;

  if (tab.loading) {
    const spin = document.createElement('div');
    spin.className = 'tab-spinner';
    el.appendChild(spin);
  } else if (tab.favicon) {
    const img = document.createElement('img');
    img.className = 'tab-favicon';
    img.src = tab.favicon;
    img.alt = '';
    img.addEventListener('error', () => {
      const wrap = document.createElement('span');
      wrap.className = 'tab-icon';
      wrap.appendChild(svgIcon(ICONS.globe, 13));
      img.replaceWith(wrap);
    });
    el.appendChild(img);
  } else {
    const wrap = document.createElement('span');
    wrap.className = 'tab-icon';
    wrap.appendChild(svgIcon(ICONS.globe, 13));
    el.appendChild(wrap);
  }

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = tab.title || 'New Tab';
  title.title = tab.title || 'New Tab';
  el.appendChild(title);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close';
  closeBtn.type = 'button';
  closeBtn.title = 'Close tab';
  closeBtn.appendChild(svgIcon(ICONS.close, 12));
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.browserAPI.closeTab(tab.id);
    showToast('Tab closed');
  });
  el.appendChild(closeBtn);

  el.addEventListener('click', () => window.browserAPI.switchTab(tab.id));

  el.addEventListener('dragstart', (e) => {
    dragFromId = tab.id;
    el.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(tab.id));
  });
  el.addEventListener('dragend', () => {
    el.classList.remove('dragging');
    dragFromId = null;
  });
  el.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    const fromId = dragFromId || Number(e.dataTransfer.getData('text/plain'));
    if (fromId && fromId !== tab.id) {
      window.browserAPI.reorderTabs(fromId, tab.id);
    }
  });

  return el;
}

function createVTab(tab) {
  const el = document.createElement('div');
  el.className = 'vtab' + (tab.active ? ' active' : '');
  el.dataset.id = tab.id;

  if (tab.favicon) {
    const img = document.createElement('img');
    img.className = 'tab-favicon';
    img.src = tab.favicon;
    img.alt = '';
    el.appendChild(img);
  } else {
    const wrap = document.createElement('span');
    wrap.className = 'tab-icon';
    wrap.appendChild(svgIcon(ICONS.globe, 13));
    el.appendChild(wrap);
  }

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = tab.title || 'New Tab';
  el.appendChild(title);

  el.addEventListener('click', () => window.browserAPI.switchTab(tab.id));
  return el;
}

function renderTabs(data) {
  currentTabs = data.tabs || [];
  adaptiveEnabled = !!data.adaptiveColorEnabled;
  btnAdaptive.classList.toggle('active-toggle', adaptiveEnabled);

  appEl.classList.toggle('sidebar-visible', !!data.sidebarVisible);

  tabStripEl.innerHTML = '';
  currentTabs.forEach(tab => tabStripEl.appendChild(createHTab(tab)));

  if (tabListEl) {
    tabListEl.innerHTML = '';
    const filtered = filterText
      ? currentTabs.filter(t =>
          (t.title || '').toLowerCase().includes(filterText) ||
          (t.url || '').toLowerCase().includes(filterText))
      : currentTabs;
    filtered.forEach(tab => tabListEl.appendChild(createVTab(tab)));
  }
}

newTabBtn.addEventListener('click', () => {
  window.browserAPI.createTab();
  showToast('New tab opened');
});

btnBack.addEventListener('click', () => window.browserAPI.goBack());
btnForward.addEventListener('click', () => window.browserAPI.goForward());
btnReload.addEventListener('click', () => window.browserAPI.reload());
btnSidebar.addEventListener('click', () => window.browserAPI.toggleSidebar());

btnAdaptive.addEventListener('click', async () => {
  const enabled = await window.browserAPI.toggleAdaptiveColor();
  adaptiveEnabled = enabled;
  btnAdaptive.classList.toggle('active-toggle', enabled);
  showToast(enabled ? 'Adaptive color on' : 'Adaptive color off');
  if (!enabled) applyChromeColor(null);
});

btnCleanCopy.addEventListener('click', doCleanCopy);

document.getElementById('btn-split')?.addEventListener('click', () => showToast('Split screen – coming soon'));
document.getElementById('btn-reader')?.addEventListener('click', () => showToast('Reader mode – coming soon'));
document.getElementById('btn-radar')?.addEventListener('click', () => showToast('Security radar – coming soon'));
document.getElementById('btn-ai')?.addEventListener('click', () => showToast('AI summarizer – coming soon'));

document.getElementById('btn-min').addEventListener('click', () => window.browserAPI.windowMinimize());
document.getElementById('btn-max').addEventListener('click', () => window.browserAPI.windowMaximize());
document.getElementById('btn-close').addEventListener('click', () => window.browserAPI.windowClose());

urlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = urlInput.value.trim();
  if (value) window.browserAPI.navigate(value);
});
urlInput.addEventListener('focus', () => urlInput.select());

if (searchInput) {
  searchInput.addEventListener('input', () => {
    filterText = searchInput.value.trim().toLowerCase();
    renderTabs({
      tabs: currentTabs,
      sidebarVisible: appEl.classList.contains('sidebar-visible'),
      adaptiveColorEnabled: adaptiveEnabled
    });
  });
}

window.browserAPI.onTabsUpdated((data) => renderTabs(data));

window.browserAPI.onUrlChanged((data) => {
  if (data && typeof data.url === 'string') {
    urlInput.value = data.url === 'about:blank' ? '' : data.url;
    updateSecurity(data.url);
  }
});

window.browserAPI.onLoadingChanged?.((data) => {
  if (!progressEl) return;
  if (data.loading) {
    progressEl.classList.remove('done');
    progressEl.classList.add('loading');
  } else {
    progressEl.classList.remove('loading');
    progressEl.classList.add('done');
    setTimeout(() => {
      progressEl.classList.remove('done');
      const bar = progressEl.querySelector('#progress-bar');
      if (bar) bar.style.width = '0%';
    }, 280);
  }
});

window.browserAPI.onPageColor?.((data) => {
  applyChromeColor(data?.color || null);
});

window.browserAPI.onFocusUrl?.(() => {
  urlInput.focus();
  urlInput.select();
});

window.browserAPI.onTriggerCleanCopy?.(() => doCleanCopy());

window.browserAPI.getTabs().then((data) => {
  if (data) renderTabs(data);
});