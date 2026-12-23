import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdminStore, defaultDataDir } from './lib/store.mjs';

const adminRoot = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(adminRoot, 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const store = new AdminStore(process.env.DIOC_ADMIN_DATA_DIR || defaultDataDir());
const sessions = new Map();
const SESSION_COOKIE = 'dioc_admin_session';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    ...extra,
  };
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, securityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  }));
  response.end(body);
}

function sendText(response, status, text, extra = {}) {
  response.writeHead(status, securityHeaders({
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    ...extra,
  }));
  response.end(text);
}

function parseCookies(request) {
  const cookie = request.headers.cookie || '';
  const result = {};
  for (const part of cookie.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  }
  return result;
}

function sessionCookie(token, clear = false) {
  const base = `${SESSION_COOKIE}=${clear ? '' : encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict`;
  return clear ? `${base}; Max-Age=0` : base;
}

function getSession(request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  const timeout = Number(store.data.settings.lockTimeoutMinutes || 15);
  session.expiresAt = Date.now() + Math.max(1, timeout) * 60 * 1000;
  return { token, ...session };
}

function requireSession(request) {
  const session = getSession(request);
  if (!session) throw new HttpError(401, 'Your session has locked. Sign in again to continue.');
  return session;
}

async function readJson(request) {
  const chunks = [];
  let total = 0;
  const maxBytes = 128 * 1024 * 1024;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) throw new HttpError(413, 'The request is too large.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON.');
  }
}

function contentType(fileName) {
  const extension = path.extname(fileName).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
  };
  return types[extension] || 'application/octet-stream';
}

async function serveStatic(request, response, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(response, 405, 'Method not allowed');
    return;
  }
  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    sendText(response, 400, 'Invalid path');
    return;
  }
  let filePath = path.resolve(distDir, relativePath || 'index.html');
  if (!filePath.startsWith(`${distDir}${path.sep}`) && filePath !== distDir) {
    sendText(response, 403, 'Forbidden');
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) filePath = path.join(filePath, 'index.html');
    const body = await fs.readFile(filePath);
    const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);
    response.writeHead(200, securityHeaders({
      'Content-Type': contentType(filePath),
      'Content-Length': body.length,
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    }));
    if (request.method === 'HEAD') response.end();
    else response.end(body);
    return;
  } catch {
    // SPA fallback for client-side routes.
  }
  try {
    const index = await fs.readFile(path.join(distDir, 'index.html'));
    response.writeHead(200, securityHeaders({
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': index.length,
    }));
    if (request.method === 'HEAD') response.end();
    else response.end(index);
  } catch {
    sendText(response, 503, 'The admin interface has not been built yet. Run "npm run build" in the admin folder.');
  }
}

async function serveMedia(response, pathname) {
  const parts = pathname.split('/').filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return ''; }
  });
  if (parts.length !== 3 || parts[0] !== 'media') {
    sendText(response, 404, 'Not found');
    return;
  }
  const [, productId, fileName] = parts;
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(productId) || !fileName || fileName !== path.basename(fileName)) {
    sendText(response, 404, 'Not found');
    return;
  }
  try {
    const filePath = store.productImagePath(productId, fileName);
    const body = await fs.readFile(filePath);
    response.writeHead(200, securityHeaders({
      'Content-Type': contentType(fileName),
      'Content-Length': body.length,
      'Cache-Control': 'private, max-age=31536000, immutable',
    }));
    response.end(body);
  } catch {
    sendText(response, 404, 'Image not found');
  }
}

async function handleApi(request, response, url) {
  const { pathname } = url;
  const method = request.method || 'GET';

  if (pathname === '/api/status' && method === 'GET') {
    const session = getSession(request);
    sendJson(response, 200, {
      setupRequired: !store.data.admin,
      authenticated: Boolean(session),
      username: session?.username || null,
    });
    return;
  }

  if (pathname === '/api/setup' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.setupAdmin(body.username, body.password);
    sendJson(response, 200, { ok: true, recoveryKey: result.recoveryKey });
    return;
  }

  if (pathname === '/api/login' && method === 'POST') {
    const body = await readJson(request);
    const user = await store.verifyLogin(body.username, body.password);
    const token = randomBytes(32).toString('hex');
    const timeout = Number(store.data.settings.lockTimeoutMinutes || 15);
    sessions.set(token, { username: user.username, expiresAt: Date.now() + timeout * 60 * 1000 });
    response.setHeader('Set-Cookie', sessionCookie(token));
    sendJson(response, 200, { ok: true, username: user.username });
    return;
  }

  if (pathname === '/api/logout' && method === 'POST') {
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) sessions.delete(token);
    response.setHeader('Set-Cookie', sessionCookie('', true));
    sendJson(response, 200, { ok: true });
    return;
  }

  if (pathname === '/api/recover' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.recoverPassword(body.username, body.recoveryKey, body.newPassword);
    for (const [token, session] of sessions.entries()) {
      if (session.username === String(body.username || '').trim()) sessions.delete(token);
    }
    sendJson(response, 200, { ok: true, recoveryKey: result.recoveryKey });
    return;
  }

  const session = requireSession(request);

  if (pathname === '/api/session' && method === 'GET') {
    sendJson(response, 200, { username: session.username, settings: store.getPublicSettings() });
    return;
  }

  if (pathname === '/api/dashboard' && method === 'GET') {
    sendJson(response, 200, store.getDashboard());
    return;
  }

  if (pathname === '/api/products' && method === 'GET') {
    sendJson(response, 200, store.listProducts());
    return;
  }

  if (pathname === '/api/products' && method === 'POST') {
    const body = await readJson(request);
    const product = await store.saveProduct(body);
    const publish = await store.autoPublishAfterChange();
    sendJson(response, 200, { product, publish });
    return;
  }

  const productMatch = /^\/api\/products\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (productMatch && method === 'DELETE') {
    const id = productMatch[1];
    const permanent = url.searchParams.get('permanent') === '1';
    const result = permanent ? await store.deleteProduct(id) : await store.archiveProduct(id);
    const publish = await store.autoPublishAfterChange();
    sendJson(response, 200, { result, publish });
    return;
  }

  const stockMatch = /^\/api\/products\/([A-Za-z0-9_-]+)\/stock$/.exec(pathname);
  if (stockMatch && method === 'POST') {
    const body = await readJson(request);
    const product = await store.adjustStock(stockMatch[1], body.delta, body.reason);
    const publish = await store.autoPublishAfterChange();
    sendJson(response, 200, { product, publish });
    return;
  }

  if (pathname === '/api/inventory' && method === 'GET') {
    sendJson(response, 200, store.getInventoryLog());
    return;
  }

  if (pathname === '/api/settings' && method === 'GET') {
    sendJson(response, 200, store.getPublicSettings());
    return;
  }

  if (pathname === '/api/settings' && method === 'PUT') {
    const body = await readJson(request);
    sendJson(response, 200, await store.updateSettings(body));
    return;
  }

  if (pathname === '/api/activity' && method === 'GET') {
    sendJson(response, 200, store.getActivityLog());
    return;
  }

  if (pathname === '/api/publishing' && method === 'GET') {
    sendJson(response, 200, {
      settings: {
        websiteRepository: store.data.settings.websiteRepository,
        storefrontUrl: store.data.settings.storefrontUrl,
        autoPublish: store.data.settings.autoPublish,
      },
      jobs: store.listPublishingJobs(),
    });
    return;
  }

  if (pathname === '/api/publishing' && method === 'POST') {
    const body = await readJson(request);
    const mode = body.mode === 'push' ? 'push' : 'prepare';
    sendJson(response, 200, await store.publishCatalogue(mode));
    return;
  }

  if (pathname === '/api/publishing/import' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.importCatalogue(body.catalog);
    sendJson(response, 200, result);
    return;
  }

  if (pathname === '/api/export' && method === 'GET') {
    const catalog = await store.buildExport();
    const body = `${JSON.stringify(catalog, null, 2)}\n`;
    response.writeHead(200, securityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="dioc-products-export.json"',
      'Content-Length': Buffer.byteLength(body),
    }));
    response.end(body);
    return;
  }

  if (pathname === '/api/backups' && method === 'GET') {
    sendJson(response, 200, await store.listBackups());
    return;
  }

  if (pathname === '/api/backups' && method === 'POST') {
    const body = await readJson(request);
    sendJson(response, 200, await store.createBackup(body.passphrase));
    return;
  }

  const restoreMatch = /^\/api\/backups\/([^/]+)\/restore$/.exec(pathname);
  if (restoreMatch && method === 'POST') {
    const body = await readJson(request);
    const fileName = decodeURIComponent(restoreMatch[1]);
    const result = await store.restoreBackup(fileName, body.passphrase);
    sessions.clear();
    response.setHeader('Set-Cookie', sessionCookie('', true));
    sendJson(response, 200, { ok: true, ...result });
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
}

await store.init();

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || `${host}:${port}`}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url);
      return;
    }
    if (url.pathname.startsWith('/media/')) {
      await serveMedia(response, url.pathname);
      return;
    }
    await serveStatic(request, response, url.pathname);
  } catch (error) {
    if (response.headersSent) {
      response.end();
      return;
    }
    const status = error instanceof HttpError ? error.status : 400;
    const message = error instanceof Error ? error.message : 'Unexpected error.';
    if (status >= 500) console.error(error);
    sendJson(response, status, { error: message });
  }
});

server.listen(port, host, () => {
  console.log(`DIOC Studio is running at http://${host}:${port}`);
  console.log(`Local data directory: ${store.dataDir}`);
});
