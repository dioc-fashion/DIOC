import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdminStore } from '../lib/store.mjs';

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';

async function freshStore(options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dioc-studio-test-'));
  const store = new AdminStore(dir, {
    deployToCloudflare: async () => ({ versionId: 'test-version', message: 'Deployed to Cloudflare (version test-version).' }),
    ...options,
  });
  await store.init();
  await store.setupAdmin('owner', 'correct horse battery');
  return { dir, store };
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

test('setup and login work with hashed credentials and reject a wrong password', async () => {
  const { store } = await freshStore();
  assert.equal(store.data.admin.username, 'owner');
  assert.notEqual(store.data.admin.passwordHash, 'correct horse battery');
  const login = await store.verifyLogin('owner', 'correct horse battery');
  assert.equal(login.username, 'owner');
  await assert.rejects(() => store.verifyLogin('owner', 'wrong password'), /incorrect/i);
  await assert.rejects(() => store.recoverPassword('owner', 'invalid-key', 'a new long password'), /incorrect/i);
});

test('recovery rotates the key and allows sign in with the new password', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dioc-studio-test-'));
  const store = new AdminStore(dir);
  await store.init();
  const setup = await store.setupAdmin('owner', 'correct horse battery');
  const result = await store.recoverPassword('owner', setup.recoveryKey, 'a brand new password');
  assert.match(result.recoveryKey, /^[A-F0-9-]+$/);
  await assert.rejects(() => store.recoverPassword('owner', setup.recoveryKey, 'another password'), /incorrect/i);
  const login = await store.verifyLogin('owner', 'a brand new password');
  assert.equal(login.username, 'owner');
});

test('product create, edit, stock adjustment, archive and permanent delete', async () => {
  const { store } = await freshStore();
  const created = await store.saveProduct(productInput());
  assert.equal(created.name, 'Aria Linen Dress');
  assert.equal(created.images.length, 1);
  assert.ok(created.images[0].url.startsWith('/media/'));
  const imagePath = store.productImagePath(created.id, created.images[0].fileName);
  await fs.access(imagePath);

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
  await assert.rejects(() => fs.access(imagePath));
});

test('duplicate SKUs and invalid sale prices are rejected', async () => {
  const { store } = await freshStore();
  await store.saveProduct(productInput({ sku: 'UNIQUE-1' }));
  await assert.rejects(() => store.saveProduct(productInput({ name: 'Another', sku: 'unique-1' })), /already used/i);
  await assert.rejects(() => store.saveProduct(productInput({ sku: 'SALE-1', isSale: true, previousPrice: 100, price: 200 })), /previous price/i);
});

test('export and import preserve product data and images', async () => {
  const { store } = await freshStore();
  const created = await store.saveProduct(productInput());
  const exported = await store.buildExport();
  assert.equal(exported.format_version, 1);
  assert.equal(exported.products[0].images[0].data_url, tinyPng);

  const second = new AdminStore(await fs.mkdtemp(path.join(os.tmpdir(), 'dioc-studio-import-')));
  await second.init();
  const result = await second.importCatalogue(exported);
  assert.equal(result.imported, 1);
  const imported = second.getProduct(created.id);
  assert.equal(imported.name, created.name);
  assert.equal(imported.images.length, 1);
});

test('encrypted backups restore data and reject wrong passphrases', async () => {
  const { store } = await freshStore();
  const created = await store.saveProduct(productInput());
  const backup = await store.createBackup('backup-passphrase');
  assert.ok(backup.fileName.endsWith('.diocbackup'));
  await store.deleteProduct((await store.archiveProduct(created.id)).id);
  assert.equal(store.listProducts().length, 0);

  await assert.rejects(() => store.restoreBackup(backup.fileName, 'wrong-passphrase'), /incorrect|damaged/i);
  const restored = await store.restoreBackup(backup.fileName, 'backup-passphrase');
  assert.equal(restored.products, 1);
  assert.equal(store.getProduct(created.id).name, created.name);
});

test('prepare and push publish a catalogue snapshot and deploy to Cloudflare', async () => {
  const deployCalls = [];
  const { store } = await freshStore({
    deployToCloudflare: async (repoPath, storefrontUrl) => {
      deployCalls.push({ repoPath, storefrontUrl });
      return { versionId: 'abcdef123456', message: 'Deployed to Cloudflare (version abcdef123456).' };
    },
  });
  const repo = await fs.mkdtemp(path.join(os.tmpdir(), 'dioc-studio-repo-'));
  const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'dioc-studio-remote-'));
  await fs.mkdir(path.join(repo, 'admin', 'lib'), { recursive: true });
  await fs.mkdir(path.join(repo, 'lib'), { recursive: true });
  await fs.copyFile(path.join(adminRoot, 'publish-local-catalog.mjs'), path.join(repo, 'admin', 'publish-local-catalog.mjs'));
  await fs.copyFile(path.join(adminRoot, 'lib', 'catalog-publish.mjs'), path.join(repo, 'admin', 'lib', 'catalog-publish.mjs'));
  await fs.writeFile(path.join(repo, 'lib', 'published-catalog.manifest.json'), JSON.stringify({ generatedAt: '2000-01-01T00:00:00.000Z' }), 'utf8');
  await fs.writeFile(path.join(repo, '.gitignore'), 'node_modules/\n', 'utf8');
  execFileSync('git', ['init', '--bare'], { cwd: remote });
  execFileSync('git', ['init'], { cwd: repo });
  execFileSync('git', ['config', 'user.name', 'DIOC Test'], { cwd: repo });
  execFileSync('git', ['config', 'user.email', 'test@example.test'], { cwd: repo });
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['commit', '-m', 'Initial fixture'], { cwd: repo });
  execFileSync('git', ['remote', 'add', 'origin', remote], { cwd: repo });
  execFileSync('git', ['push', '-u', 'origin', 'HEAD'], { cwd: repo });

  await store.saveProduct(productInput());
  await store.updateSettings({ websiteRepository: repo });
  const prepared = await store.publishCatalogue('prepare');
  assert.equal(prepared.job.status, 'prepared');
  assert.equal(deployCalls.length, 0);
  const manifest = JSON.parse(await fs.readFile(path.join(repo, 'lib', 'published-catalog.manifest.json'), 'utf8'));
  assert.equal(manifest.productCount, 1);

  const pushed = await store.publishCatalogue('push');
  assert.equal(pushed.job.status, 'published');
  assert.match(pushed.job.commitHash, /^[a-f0-9]{40}$/);
  assert.equal(pushed.job.cloudflareVersionId, 'abcdef123456');
  assert.match(pushed.job.message, /Deployed to Cloudflare/i);
  assert.equal(deployCalls.length, 1);
  assert.equal(deployCalls[0].repoPath, repo);
  assert.equal(deployCalls[0].storefrontUrl, 'https://dioc-storefront.dominicnjoroge079.workers.dev');
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }).trim(), '');
});
