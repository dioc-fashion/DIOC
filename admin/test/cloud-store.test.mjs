import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CloudAdminStore } from '../lib/cloud-store.mjs';
import worker from '../worker.mjs';

const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';

class MockD1 {
  constructor() {
    this.state = null;
    this.revision = 0;
    this.sessions = new Map();
  }

  prepare(sql) {
    const db = this;
    const normalized = sql.replace(/\s+/g, ' ').trim();
    const statement = {
      args: [],
      bind(...args) {
        statement.args = args;
        return statement;
      },
      async first() {
        if (/^SELECT data, revision FROM admin_state WHERE id = 1$/i.test(normalized)) {
          if (!db.state) return null;
          return { data: db.state, revision: db.revision };
        }
        if (/^SELECT username, expires_at FROM admin_sessions WHERE token_hash = \?$/i.test(normalized)) {
          const row = db.sessions.get(statement.args[0]);
          return row ? { username: row.username, expires_at: row.expiresAt } : null;
        }
        throw new Error(`Unsupported D1 first query: ${normalized}`);
      },
      async run() {
        if (/^INSERT OR IGNORE INTO admin_state/i.test(normalized)) {
          if (!db.state) {
            db.state = statement.args[0];
            db.revision = 0;
          }
          return { meta: { changes: 1 } };
        }
        if (/^UPDATE admin_state SET data = \?, revision = revision \+ 1, updated_at = \? WHERE id = 1 AND revision = \?$/i.test(normalized)) {
          const [data, , expectedRevision] = statement.args;
          if (!db.state || db.revision !== expectedRevision) return { meta: { changes: 0 } };
          db.state = data;
          db.revision += 1;
          return { meta: { changes: 1 } };
        }
        if (/^DELETE FROM admin_sessions$/i.test(normalized)) {
          db.sessions.clear();
          return { meta: { changes: 1 } };
        }
        if (/^DELETE FROM admin_sessions WHERE token_hash = \?$/i.test(normalized)) {
          db.sessions.delete(statement.args[0]);
          return { meta: { changes: 1 } };
        }
        if (/^DELETE FROM admin_sessions WHERE expires_at <= \?$/i.test(normalized)) {
          for (const [tokenHash, row] of db.sessions.entries()) {
            if (row.expiresAt <= statement.args[0]) db.sessions.delete(tokenHash);
          }
          return { meta: { changes: 1 } };
        }
        if (/^DELETE FROM admin_sessions WHERE username = \?$/i.test(normalized)) {
          for (const [tokenHash, row] of db.sessions.entries()) {
            if (row.username === statement.args[0]) db.sessions.delete(tokenHash);
          }
          return { meta: { changes: 1 } };
        }
        if (/^INSERT INTO admin_sessions \(token_hash, username, expires_at\) VALUES \(\?, \?, \?\)$/i.test(normalized)) {
          db.sessions.set(statement.args[0], { username: statement.args[1], expiresAt: statement.args[2] });
          return { meta: { changes: 1 } };
        }
        if (/^UPDATE admin_sessions SET expires_at = \? WHERE token_hash = \?$/i.test(normalized)) {
          const row = db.sessions.get(statement.args[1]);
          if (row) row.expiresAt = statement.args[0];
          return { meta: { changes: row ? 1 : 0 } };
        }
        throw new Error(`Unsupported D1 run query: ${normalized}`);
      },
    };
    return statement;
  }
}

class MockKV {
  constructor() {
    this.store = new Map();
  }

  async get(key, type) {
    if (!this.store.has(key)) return null;
    const value = this.store.get(key);
    if (type === 'arrayBuffer') {
      if (value instanceof ArrayBuffer) return value.slice(0);
      if (ArrayBuffer.isView(value)) return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
      return new TextEncoder().encode(String(value)).buffer;
    }
    if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('utf8');
    if (value instanceof ArrayBuffer) return Buffer.from(value).toString('utf8');
    return String(value);
  }

  async put(key, value) {
    if (typeof value === 'string') {
      this.store.set(key, value);
    } else if (value instanceof ArrayBuffer) {
      this.store.set(key, value.slice(0));
    } else if (ArrayBuffer.isView(value)) {
      this.store.set(key, value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
    } else {
      this.store.set(key, String(value));
    }
  }

  async delete(key) {
    this.store.delete(key);
  }

  async list({ prefix = '' } = {}) {
    const keys = [...this.store.keys()]
      .filter((name) => name.startsWith(prefix))
      .sort()
      .map((name) => ({ name }));
    return { keys, list_complete: true };
  }
}

function createEnv() {
  return {
    ADMIN_DB: new MockD1(),
    ADMIN_KV: new MockKV(),
    CATALOG_KV: new MockKV(),
    DIOC_STOREFRONT_URL: 'https://dioc-storefront.example.test',
    ASSETS: {
      fetch: async () => new Response('<!doctype html><html><body>Studio</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    },
  };
}

function productInput(overrides = {}) {
  return {
    name: 'Aria Linen Dress',
    description: 'Soft linen dress.',
    sku: 'ARIA-001',
    category: 'Dresses',
    collection: 'default-women',
    targetAudience: 'women',
    price: 8500,
    previousPrice: null,
    stock: 6,
    sizes: 'S, M, L',
    colours: 'Ivory',
    tags: 'linen',
    featured: true,
    isNew: true,
    isSale: false,
    status: 'published',
    images: [{ name: 'dress.png', mimeType: 'image/png', dataUrl: tinyPng }],
    ...overrides,
  };
}

async function freshCloudStore(env = createEnv()) {
  const store = new CloudAdminStore(env, { pbkdf2Iterations: 1000 });
  await store.init();
  const setup = await store.setupAdmin('owner', 'correct horse battery');
  return { env, store, setup };
}

test('cloud store setup, login and recovery work with PBKDF2 credentials', async () => {
  const { store, setup } = await freshCloudStore();
  assert.equal(store.data.admin.username, 'owner');
  assert.notEqual(store.data.admin.passwordHash, 'correct horse battery');
  const login = await store.verifyLogin('owner', 'correct horse battery');
  assert.equal(login.username, 'owner');
  await assert.rejects(() => store.verifyLogin('owner', 'wrong password'), /incorrect/i);
  await assert.rejects(() => store.recoverPassword('owner', 'invalid-key', 'a new long password'), /incorrect/i);
  const recovered = await store.recoverPassword('owner', setup.recoveryKey, 'a brand new password');
  assert.match(recovered.recoveryKey, /^[A-F0-9-]+$/);
  await assert.rejects(() => store.recoverPassword('owner', setup.recoveryKey, 'another password'), /incorrect/i);
  assert.equal((await store.verifyLogin('owner', 'a brand new password')).username, 'owner');
});

test('cloud store product CRUD stores images in KV and cleans them up', async () => {
  const { env, store } = await freshCloudStore();
  const created = await store.saveProduct(productInput());
  assert.equal(created.name, 'Aria Linen Dress');
  assert.ok(created.images[0].url.startsWith('/media/'));
  assert.ok(env.ADMIN_KV.store.has(`media:${created.id}/${created.images[0].fileName}`));

  const updated = await store.saveProduct({
    ...productInput({ name: 'Aria Linen Dress II', price: 7200, previousPrice: 8500, isSale: true }),
    id: created.id,
    images: [{ id: created.images[0].id, mimeType: 'image/png' }],
  });
  assert.equal(updated.name, 'Aria Linen Dress II');
  assert.equal(updated.isSale, true);
  assert.equal(updated.images.length, 1);

  const adjusted = await store.adjustStock(created.id, -2, 'Two sold in boutique');
  assert.equal(adjusted.stock, 4);
  assert.equal(store.getInventoryLog()[0].change, -2);
  await assert.rejects(() => store.adjustStock(created.id, -10, 'Too many'), /below zero/i);

  await store.archiveProduct(created.id);
  assert.equal(store.getProduct(created.id).status, 'archived');
  await store.deleteProduct(created.id);
  assert.equal(store.listProducts().length, 0);
  assert.equal(env.ADMIN_KV.store.has(`media:${created.id}/${created.images[0].fileName}`), false);
});

test('cloud store export, import, prepare and publish keep the live catalogue consistent', async () => {
  const { env, store } = await freshCloudStore();
  const created = await store.saveProduct(productInput());
  const exported = await store.buildExport();
  assert.equal(exported.products[0].images[0].data_url, tinyPng);

  const prepared = await store.publishCatalogue('prepare');
  assert.equal(prepared.job.status, 'prepared');
  assert.equal(env.CATALOG_KV.store.has('catalog:manifest'), false);

  const pushed = await store.publishCatalogue('push');
  assert.equal(pushed.job.status, 'published');
  assert.match(pushed.job.message, /live storefront/i);
  const manifestText = await env.CATALOG_KV.get('catalog:manifest');
  const manifest = JSON.parse(manifestText);
  const publishedText = await env.CATALOG_KV.get('catalog:published');
  const published = JSON.parse(publishedText);
  assert.equal(manifest.productCount, 1);
  assert.equal(published[0].id, created.id);
  assert.equal(createHash('sha256').update(publishedText).digest('hex'), manifest.version);
  assert.equal(manifest.productIds[0], created.id);
  const imageName = published[0].images[0].split('/').pop();
  const storedImage = JSON.parse(await env.CATALOG_KV.get(`image:${imageName}`));
  assert.equal(storedImage.mimeType, 'image/png');
  assert.equal(Buffer.from(storedImage.data, 'base64').toString('base64'), tinyPng.split(',')[1]);

  const second = new CloudAdminStore(createEnv(), { pbkdf2Iterations: 1000 });
  await second.init();
  await second.setupAdmin('owner', 'correct horse battery');
  const imported = await second.importCatalogue(exported);
  assert.equal(imported.imported, 1);
  assert.equal(second.getProduct(created.id).name, created.name);

  await store.updateSettings({ autoPublish: true });
  await store.saveProduct(productInput({ name: 'Second Piece', sku: 'SECOND-001', status: 'published' }));
  const autoPublish = await store.autoPublishAfterChange();
  assert.equal(autoPublish.attempted, true);
  assert.equal(autoPublish.ok, true);
  const jobs = store.listPublishingJobs();
  assert.equal(jobs[0].status, 'published');
  const updatedManifest = JSON.parse(await env.CATALOG_KV.get('catalog:manifest'));
  assert.equal(updatedManifest.productCount, 2);
});

test('cloud store encrypted backups restore data and clear sessions', async () => {
  const { env, store } = await freshCloudStore();
  const created = await store.saveProduct(productInput());
  const backup = await store.createBackup('backup-passphrase');
  assert.ok(backup.fileName.endsWith('.diocbackup'));
  assert.equal((await store.listBackups())[0].fileName, backup.fileName);
  await store.deleteProduct((await store.archiveProduct(created.id)).id);
  assert.equal(store.listProducts().length, 0);
  env.ADMIN_DB.sessions.set('session-token-hash', { username: 'owner', expiresAt: Date.now() + 60_000 });

  await assert.rejects(() => store.restoreBackup(backup.fileName, 'wrong-passphrase'), /incorrect|damaged/i);
  const restored = await store.restoreBackup(backup.fileName, 'backup-passphrase');
  assert.equal(restored.products, 1);
  assert.equal(store.getProduct(created.id).name, created.name);
  assert.equal(env.ADMIN_DB.sessions.size, 0);
  assert.ok(env.ADMIN_KV.store.has(`media:${created.id}/${created.images[0].fileName}`));
});

test('cloud restore removes stale media keys that are not in the backup', async () => {
  const { env, store } = await freshCloudStore();
  const created = await store.saveProduct(productInput());
  const backup = await store.createBackup('backup-passphrase');
  env.ADMIN_KV.store.set(`media:${created.id}/stale-image.png`, new ArrayBuffer(4));
  await store.restoreBackup(backup.fileName, 'backup-passphrase');
  assert.equal(env.ADMIN_KV.store.has(`media:${created.id}/stale-image.png`), false);
  assert.ok(env.ADMIN_KV.store.has(`media:${created.id}/${created.images[0].fileName}`));
});

test('admin worker serves the SPA, authenticates sessions and publishes the catalogue', async () => {
  const env = createEnv();
  const call = async (path, init = {}) => worker.fetch(new Request(`https://dioc-studio-admin.example.test${path}`, init), env);

  let response = await call('/api/status');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { setupRequired: true, authenticated: false, username: null, runtime: 'cloud' });

  response = await call('/api/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ username: 'owner', password: 'correct horse battery' }),
  });
  assert.equal(response.status, 403);

  response = await call('/api/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'owner', password: 'correct horse battery' }),
  });
  assert.equal(response.status, 200);
  const setup = await response.json();
  assert.ok(setup.recoveryKey);

  response = await call('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'owner', password: 'incorrect password' }),
  });
  assert.equal(response.status, 400);

  response = await call('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'owner', password: 'correct horse battery' }),
  });
  assert.equal(response.status, 200);
  const setCookie = response.headers.get('set-cookie') || '';
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Secure/);
  const cookie = setCookie.split(';')[0];

  response = await call('/api/status', { headers: { Cookie: cookie } });
  assert.deepEqual(await response.json(), { setupRequired: false, authenticated: true, username: 'owner', runtime: 'cloud' });

  response = await call('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(productInput()),
  });
  assert.equal(response.status, 200);
  const createdResult = await response.json();
  assert.equal(createdResult.product.name, 'Aria Linen Dress');

  response = await call(createdResult.product.images[0].url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await response.arrayBuffer()).toString('base64'), tinyPng.split(',')[1]);

  response = await call('/api/publishing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ mode: 'push' }),
  });
  assert.equal(response.status, 200);
  const publishResult = await response.json();
  assert.equal(publishResult.job.status, 'published');
  const manifestText = await env.CATALOG_KV.get('catalog:manifest');
  const publishedText = await env.CATALOG_KV.get('catalog:published');
  assert.equal(JSON.parse(manifestText).productCount, 1);
  assert.equal(createHash('sha256').update(publishedText).digest('hex'), JSON.parse(manifestText).version);

  response = await call('/');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy') || '', /default-src 'self'/);
  assert.equal(response.headers.get('x-frame-options'), 'DENY');

  response = await call('/api/logout', { method: 'POST', headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  response = await call('/api/products', { headers: { Cookie: cookie } });
  assert.equal(response.status, 401);
});
