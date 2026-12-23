import { createHash } from 'node:crypto';
import { CloudAdminStore, readAdminMedia } from './lib/cloud-store.mjs';

const SESSION_COOKIE = 'dioc_admin_session';
const STATIC_CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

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
    'Strict-Transport-Security': 'max-age=31536000',
    ...extra,
  };
}

function sendJson(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: securityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    }),
  });
}

function sendText(text, status, extraHeaders = {}) {
  return new Response(text, {
    status,
    headers: securityHeaders({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    }),
  });
}

function parseCookies(request) {
  const cookie = request.headers.get('cookie') || '';
  const result = {};
  for (const part of cookie.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(value);
      } catch {
        result[key] = value;
      }
    }
  }
  return result;
}

function sessionCookie(token, secure, clear = false) {
  const base = `${SESSION_COOKIE}=${clear ? '' : encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
  return clear ? `${base}; Max-Age=0` : base;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function isSecureRequest(url) {
  return url.protocol === 'https:';
}

function assertSameOrigin(request, url) {
  const method = request.method || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) throw new HttpError(403, 'Cross-origin requests are not allowed.');
}

async function readJson(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(length) && length > 100 * 1024 * 1024) throw new HttpError(413, 'The request is too large.');
  let text = '';
  try {
    text = await request.text();
  } catch {
    throw new HttpError(400, 'The request body could not be read.');
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON.');
  }
}

async function getSession(request, store) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = await store.db
    .prepare('SELECT username, expires_at FROM admin_sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first();
  if (!row) return null;
  const now = Date.now();
  if (Number(row.expires_at) <= now) {
    await store.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  const timeout = Math.max(1, Number(store.data.settings.lockTimeoutMinutes || 15));
  const expiresAt = now + timeout * 60 * 1000;
  await store.db
    .prepare('UPDATE admin_sessions SET expires_at = ? WHERE token_hash = ?')
    .bind(expiresAt, tokenHash)
    .run();
  return { tokenHash, username: row.username, expiresAt };
}

async function requireSession(request, store) {
  const session = await getSession(request, store);
  if (!session) throw new HttpError(401, 'Your session has locked. Sign in again to continue.');
  return session;
}

async function serveMedia(env, url) {
  const parts = url.pathname.split('/').filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return '';
    }
  });
  if (parts.length !== 3 || parts[0] !== 'media') return sendText('Not found', 404);
  const [, productId, fileName] = parts;
  const media = await readAdminMedia(env, productId, fileName);
  if (!media) return sendText('Image not found', 404);
  return new Response(media.bytes, {
    status: 200,
    headers: securityHeaders({
      'Content-Type': media.contentType,
      'Content-Length': String(media.bytes.byteLength),
      'Cache-Control': 'private, max-age=31536000, immutable',
    }),
  });
}

async function handleApi(request, env, url) {
  assertSameOrigin(request, url);
  const store = new CloudAdminStore(env);
  await store.init();
  const { pathname } = url;
  const method = request.method || 'GET';
  const secure = isSecureRequest(url);

  if (pathname === '/api/status' && method === 'GET') {
    const session = await getSession(request, store);
    return sendJson({
      setupRequired: !store.data.admin,
      authenticated: Boolean(session),
      username: session?.username || null,
      runtime: 'cloud',
    });
  }

  if (pathname === '/api/setup' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.setupAdmin(body.username, body.password);
    return sendJson({ ok: true, recoveryKey: result.recoveryKey });
  }

  if (pathname === '/api/login' && method === 'POST') {
    const body = await readJson(request);
    const user = await store.verifyLogin(body.username, body.password);
    const token = randomToken();
    const timeout = Math.max(1, Number(store.data.settings.lockTimeoutMinutes || 15));
    const expiresAt = Date.now() + timeout * 60 * 1000;
    await store.db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(Date.now()).run();
    await store.db
      .prepare('INSERT INTO admin_sessions (token_hash, username, expires_at) VALUES (?, ?, ?)')
      .bind(hashToken(token), user.username, expiresAt)
      .run();
    return sendJson({ ok: true, username: user.username }, 200, { 'Set-Cookie': sessionCookie(token, secure) });
  }

  if (pathname === '/api/logout' && method === 'POST') {
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) {
      await store.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(hashToken(token)).run();
    }
    return sendJson({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', secure, true) });
  }

  if (pathname === '/api/recover' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.recoverPassword(body.username, body.recoveryKey, body.newPassword);
    await store.db
      .prepare('DELETE FROM admin_sessions WHERE username = ?')
      .bind(String(body.username || '').trim())
      .run();
    return sendJson({ ok: true, recoveryKey: result.recoveryKey });
  }

  const session = await requireSession(request, store);

  if (pathname === '/api/session' && method === 'GET') {
    return sendJson({ username: session.username, settings: store.getPublicSettings(), runtime: 'cloud' });
  }

  if (pathname === '/api/dashboard' && method === 'GET') {
    return sendJson(store.getDashboard());
  }

  if (pathname === '/api/products' && method === 'GET') {
    return sendJson(store.listProducts());
  }

  if (pathname === '/api/products' && method === 'POST') {
    const body = await readJson(request);
    const product = await store.saveProduct(body);
    const publish = await store.autoPublishAfterChange();
    return sendJson({ product, publish });
  }

  const productMatch = /^\/api\/products\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (productMatch && method === 'DELETE') {
    const id = productMatch[1];
    const permanent = url.searchParams.get('permanent') === '1';
    const result = permanent ? await store.deleteProduct(id) : await store.archiveProduct(id);
    const publish = await store.autoPublishAfterChange();
    return sendJson({ result, publish });
  }

  const stockMatch = /^\/api\/products\/([A-Za-z0-9_-]+)\/stock$/.exec(pathname);
  if (stockMatch && method === 'POST') {
    const body = await readJson(request);
    const product = await store.adjustStock(stockMatch[1], body.delta, body.reason);
    const publish = await store.autoPublishAfterChange();
    return sendJson({ product, publish });
  }

  if (pathname === '/api/inventory' && method === 'GET') {
    return sendJson(store.getInventoryLog());
  }

  if (pathname === '/api/settings' && method === 'GET') {
    return sendJson(store.getPublicSettings());
  }

  if (pathname === '/api/settings' && method === 'PUT') {
    const body = await readJson(request);
    return sendJson(await store.updateSettings(body));
  }

  if (pathname === '/api/activity' && method === 'GET') {
    return sendJson(store.getActivityLog());
  }

  if (pathname === '/api/publishing' && method === 'GET') {
    return sendJson({
      settings: {
        websiteRepository: store.data.settings.websiteRepository,
        storefrontUrl: store.data.settings.storefrontUrl,
        autoPublish: store.data.settings.autoPublish,
        runtime: 'cloud',
      },
      jobs: store.listPublishingJobs(),
    });
  }

  if (pathname === '/api/publishing' && method === 'POST') {
    const body = await readJson(request);
    const mode = body.mode === 'push' ? 'push' : 'prepare';
    return sendJson(await store.publishCatalogue(mode));
  }

  if (pathname === '/api/publishing/import' && method === 'POST') {
    const body = await readJson(request);
    const result = await store.importCatalogue(body.catalog);
    return sendJson(result);
  }

  if (pathname === '/api/export' && method === 'GET') {
    const catalog = await store.buildExport();
    const body = `${JSON.stringify(catalog, null, 2)}\n`;
    return new Response(body, {
      status: 200,
      headers: securityHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="dioc-products-export.json"',
        'Cache-Control': 'no-store',
      }),
    });
  }

  if (pathname === '/api/backups' && method === 'GET') {
    return sendJson(await store.listBackups());
  }

  if (pathname === '/api/backups' && method === 'POST') {
    const body = await readJson(request);
    return sendJson(await store.createBackup(body.passphrase));
  }

  const restoreMatch = /^\/api\/backups\/([^/]+)\/restore$/.exec(pathname);
  if (restoreMatch && method === 'POST') {
    const body = await readJson(request);
    const fileName = decodeURIComponent(restoreMatch[1]);
    const result = await store.restoreBackup(fileName, body.passphrase);
    await store.db.prepare('DELETE FROM admin_sessions').run();
    return sendJson({ ok: true, ...result }, 200, { 'Set-Cookie': sessionCookie('', secure, true) });
  }

  return sendJson({ error: 'Not found.' }, 404);
}

async function serveStatic(request, env) {
  const response = await env.ASSETS.fetch(request);
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Strict-Transport-Security', 'max-age=31536000');
  headers.set('Content-Security-Policy', STATIC_CSP);
  const contentType = headers.get('Content-Type') || '';
  if (contentType.includes('text/html')) headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, url);
      if (url.pathname.startsWith('/media/')) return await serveMedia(env, url);
      if (env.ASSETS) return await serveStatic(request, env);
      return sendText('Not found', 404);
    } catch (error) {
      if (error instanceof HttpError) return sendJson({ error: error.message }, error.status);
      return sendJson({ error: error instanceof Error ? error.message : 'Unexpected error.' }, 400);
    }
  },
};
