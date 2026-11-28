// shell.js
const appEl = document.getElementById('app');
const tabListEl = document.getElementById('tab-list');
const htabbarEl = document.getElementById('htabbar');
const urlInput = document.getElementById('url-input');
const urlSecurity = document.getElementById('url-security');
const newTabBtn = document.getElementById('new-tab-btn');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnOrientation = document.getElementById('btn-orientation');
const btnSidebar = document.getElementById('btn-sidebar');
const urlForm = document.getElementById('url-form');
const searchInput = document.getElementById('search-tabs');
const progressEl = document.getElementById('progress');
const toastEl = document.getElementById('toast');

let currentTabs = [];
let currentOrientation = 'vertical';
let filterText = '';

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function isSecure(url) {
  return typeof url === 'string' && (url.startsWith('https://') || url.startsWith('about:'));
}

function updateSecurity(url) {
  if (isSecure(url)) {
    urlSecurity.textContent = '🔒';
    urlSecurity.classList.remove('insecure');
    urlSecurity.title = 'Connection is secure';
  } else {
    urlSecurity.textContent = '⚠️';
    urlSecurity.classList.add('insecure');
    urlSecurity.title = 'Connection is not secure';
  }
}

function createTabElement(tab, horizontal = false) {
  const el = document.createElement('div');
  el.className = (horizontal ? 'htab' : 'tab-item') +
    (tab.active ? ' active' : '') +
    (tab.pinned ? ' pinned' : '');
  el.dataset.id = tab.id;

  // Favicon or spinner
  if (tab.loading) {
    const spin = document.createElement('div');
    spin.className = 'tab-spinner';
    el.appendChild(spin);
  } else if (tab.favicon) {
    const img = document.createElement('img');
    img.className = 'tab-favicon';
    img.src = tab.favicon;
    img.alt = '';
    img.onerror = () => { img.replaceWith(Object.assign(document.createElement('div'), { className: 'tab-favicon placeholder', textContent: '🌐' })); };
    el.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'tab-favicon placeholder';
    ph.textContent = '🌐';
    el.appendChild(ph);
  }

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = tab.title || 'New Tab';
  title.title = tab.title || 'New Tab';
  el.appendChild(title);

  if (!horizontal) {
    const pinBtn = document.createElement('button');
    pinBtn.className = 'tab-pin';
    pinBtn.type = 'button';
    pinBtn.textContent = tab.pinned ? '📌' : '📍';
    pinBtn.title = tab.pinned ? 'Unpin' : 'Pin tab';
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.browserAPI.togglePin(tab.id);
    });
    el.appendChild(pinBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.title = 'Close tab';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.browserAPI.closeTab(tab.id);
    showToast('Tab closed');
  });
  el.appendChild(closeBtn);

  el.addEventListener('click', () => window.browserAPI.switchTab(tab.id));
  return el;
}

function renderTabs(data) {
  currentTabs = data.tabs || [];
  currentOrientation = data.orientation || 'vertical';

  appEl.classList.toggle('horizontal', currentOrientation === 'horizontal');
  appEl.classList.toggle('collapsed', !!data.sidebarCollapsed);
  appEl.classList.toggle('vertical', currentOrientation === 'vertical');

  const filtered = filterText
    ? currentTabs.filter(t => (t.title || '').toLowerCase().includes(filterText) || (t.url || '').toLowerCase().includes(filterText))
    : currentTabs;

  // Vertical list
  tabListEl.innerHTML = '';
  // Pinned first
  const pinned = filtered.filter(t => t.pinned);
  const normal = filtered.filter(t => !t.pinned);
  [...pinned, ...normal].forEach(tab => {
    tabListEl.appendChild(createTabElement(tab, false));
  });

  // Horizontal bar
  htabbarEl.innerHTML = '';
  if (currentOrientation === 'horizontal') {
    currentTabs.forEach(tab => {
      htabbarEl.appendChild(createTabElement(tab, true));
    });
    const add = document.createElement('button');
    add.className = 'toolbar-btn';
    add.type = 'button';
    add.textContent = '+';
    add.title = 'New Tab';
    add.style.marginLeft = '4px';
    add.addEventListener('click', () => window.browserAPI.createTab());
    htabbarEl.appendChild(add);
  }
}

newTabBtn.addEventListener('click', () => {
  window.browserAPI.createTab();
  showToast('New tab opened');
});

btnBack.addEventListener('click', () => window.browserAPI.goBack());
btnForward.addEventListener('click', () => window.browserAPI.goForward());
btnReload.addEventListener('click', () => window.browserAPI.reload());

btnOrientation.addEventListener('click', () => {
  const next = currentOrientation === 'vertical' ? 'horizontal' : 'vertical';
  window.browserAPI.setOrientation(next);
  showToast(next === 'vertical' ? 'Vertical tabs' : 'Horizontal tabs');
});

btnSidebar.addEventListener('click', () => {
  window.browserAPI.toggleSidebar();
});

urlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = urlInput.value.trim();
  if (value) window.browserAPI.navigate(value);
});

urlInput.addEventListener('focus', () => urlInput.select());

searchInput.addEventListener('input', () => {
  filterText = searchInput.value.trim().toLowerCase();
  renderTabs({ tabs: currentTabs, orientation: currentOrientation, sidebarCollapsed: appEl.classList.contains('collapsed') });
});

window.browserAPI.onTabsUpdated((data) => renderTabs(data));

window.browserAPI.onUrlChanged((data) => {
  if (data && typeof data.url === 'string') {
    urlInput.value = data.url === 'about:blank' ? '' : data.url;
    updateSecurity(data.url);
  }
});

window.browserAPI.onLoadingChanged((data) => {
  if (data.loading) {
    progressEl.classList.remove('done');
    progressEl.classList.add('loading');
  } else {
    progressEl.classList.remove('loading');
    progressEl.classList.add('done');
    setTimeout(() => {
      progressEl.classList.remove('done');
      progressEl.querySelector('#progress-bar').style.width = '0%';
    }, 280);
  }
});

window.browserAPI.onFocusUrl(() => {
  urlInput.focus();
  urlInput.select();
});

window.browserAPI.getTabs().then((data) => {
  if (data) renderTabs(data);
});