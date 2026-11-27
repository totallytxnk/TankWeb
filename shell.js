// shell.js
const tabListEl = document.getElementById('tab-list');
const urlInput = document.getElementById('url-input');
const newTabBtn = document.getElementById('new-tab-btn');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const urlForm = document.getElementById('url-form');

function renderTabs(data) {
  const { tabs, activeTabId } = data;
  tabListEl.innerHTML = '';
  for (const tab of tabs) {
    const item = document.createElement('div');
    item.className = 'tab-item' + (tab.active ? ' active' : '');
    item.dataset.id = tab.id;

    const title = document.createElement('span');
    title.className = 'tab-title';
    title.textContent = tab.title || 'New Tab';
    title.title = tab.title || 'New Tab';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'tab-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.title = 'Close tab';

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.browserAPI.closeTab(tab.id);
    });

    item.addEventListener('click', () => {
      window.browserAPI.switchTab(tab.id);
    });

    item.appendChild(title);
    item.appendChild(closeBtn);
    tabListEl.appendChild(item);
  }
}

newTabBtn.addEventListener('click', () => {
  window.browserAPI.createTab();
});

btnBack.addEventListener('click', () => window.browserAPI.goBack());
btnForward.addEventListener('click', () => window.browserAPI.goForward());
btnReload.addEventListener('click', () => window.browserAPI.reload());

urlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = urlInput.value.trim();
  if (value) {
    window.browserAPI.navigate(value);
  }
});

urlInput.addEventListener('focus', () => {
  urlInput.select();
});

window.browserAPI.onTabsUpdated((data) => {
  renderTabs(data);
});

window.browserAPI.onUrlChanged((data) => {
  if (data && typeof data.url === 'string') {
    urlInput.value = data.url === 'about:blank' ? '' : data.url;
  }
});

window.browserAPI.getTabs().then((data) => {
  if (data) renderTabs(data);
});