const ONLINE_ADMIN_URL = 'https://dioc-studio-admin.dominicnjoroge079.workers.dev';
const LOCAL_ADMIN_URL = 'http://127.0.0.1:4173';
const STOREFRONT_URL = 'https://dioc-storefront.dominicnjoroge079.workers.dev';

const ALLOWED_URLS = new Set([ONLINE_ADMIN_URL, LOCAL_ADMIN_URL, STOREFRONT_URL]);

function openStudioWindow(url, mode) {
  const cleanUrl = String(url || '').replace(/\/+$/, '');
  if (!ALLOWED_URLS.has(cleanUrl)) return;
  chrome.windows.create({
    url: cleanUrl,
    type: mode === 'tab' ? 'normal' : 'popup',
    width: 1280,
    height: 860,
    focused: true,
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === 'open-studio') {
    openStudioWindow(message.url, message.mode);
    sendResponse({ ok: true });
  }
});

chrome.action.onClicked.addListener(() => openStudioWindow(ONLINE_ADMIN_URL, 'window'));
