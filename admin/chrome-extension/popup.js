const TARGETS = {
  'open-online': 'https://dioc-studio-admin.dominicnjoroge079.workers.dev',
  'open-local': 'http://127.0.0.1:4173',
  'open-storefront': 'https://dioc-storefront.dominicnjoroge079.workers.dev',
};

for (const [id, url] of Object.entries(TARGETS)) {
  document.getElementById(id)?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'open-studio', url, mode: 'window' });
    window.close();
  });
}
