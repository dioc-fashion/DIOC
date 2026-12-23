import { randomUUID } from 'node:crypto';
import { decodeImageDataUrl, validateProductInput } from './product-rules.mjs';
import { buildPublishedCatalogue } from './catalog-publish.mjs';

const DEFAULT_STOREFRONT_URL = 'https://dioc-storefront.dominicnjoroge079.workers.dev';
const PBKDF2_ITERATIONS = 60_000;
const MAX_BACKUP_BYTES = 24 * 1024 * 1024;
const BACKUP_KDF = 'pbkdf2-sha256';
const textEncoder = new TextEncoder();

function nowIso() {
  return new Date().toISOString();
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function createRecoveryKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(15));
  return bytesToHex(bytes).toUpperCase().match(/.{1,5}/g).join('-');
}

function constantTimeEqualHex(leftHex, rightHex) {
  if (typeof leftHex !== 'string' || typeof rightHex !== 'string') return false;
  const left = Buffer.from(leftHex, 'hex');
  const right = Buffer.from(rightHex, 'hex');
  if (!left.length || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

function assertPlainFileName(name) {
  if (!name || name !== name.split(/[\\/]/).pop() || name.includes('..') || /[\\/]/.test(name)) {
    throw new Error('Invalid file name.');
  }
}

function toArrayBuffer(bytes) {
  const copy = new Uint8Array(bytes);
  return copy.buffer;
}

function mediaKey(productId, fileName) {
  return `media:${productId}/${fileName}`;
}

export function contentTypeForFileName(fileName) {
  const extension = String(fileName || '').toLowerCase().split('.').pop();
  const types = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  return types[extension] || 'application/octet-stream';
}

export async function readAdminMedia(env, productId, fileName) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(String(productId || '')) || !fileName) return null;
  try {
    assertPlainFileName(fileName);
  } catch {
    return null;
  }
  const bytes = await env.ADMIN_KV.get(mediaKey(productId, fileName), 'arrayBuffer');
  if (!bytes) return null;
  return { bytes, contentType: contentTypeForFileName(fileName) };
}

async function deleteKvPrefix(kv, prefix) {
  let cursor;
  do {
    const result = await kv.list({ prefix, cursor });
    for (const key of result.keys || []) await kv.delete(key.name);
    cursor = result.list_complete ? undefined : result.cursor;
  } while (cursor);
}

function defaultStorefrontUrl(env) {
  return (env && env.DIOC_STOREFRONT_URL) || DEFAULT_STOREFRONT_URL;
}

function createCloudDefaultStore(env) {
  return {
    version: 1,
    admin: null,
    settings: {
      storeName: 'DIOC',
      storePhone: '+254 753 672 051',
      storeEmail: 'dominicnjoroge079@gmail.com',
      currency: 'KES',
      lowStockThreshold: 3,
      lockTimeoutMinutes: 15,
      websiteRepository: '',
      storefrontUrl: defaultStorefrontUrl(env),
      autoPublish: false,
    },
    products: [],
    inventoryLog: [],
    activityLog: [],
    publishingJobs: [],
    backups: [],
  };
}

export class CloudAdminStore {
  constructor(env, options = {}) {
    this.env = env;
    this.db = env.ADMIN_DB;
    this.kv = env.ADMIN_KV;
    this.catalogKv = env.CATALOG_KV || null;
    this.iterations = Number(options.pbkdf2Iterations) || PBKDF2_ITERATIONS;
    this.data = createCloudDefaultStore(env);
    this.revision = 0;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    let row = await this.db.prepare('SELECT data, revision FROM admin_state WHERE id = 1').first();
    if (!row) {
      const defaults = createCloudDefaultStore(this.env);
      await this.db.prepare('INSERT OR IGNORE INTO admin_state (id, data, revision, updated_at) VALUES (1, ?, 0, ?)')
        .bind(JSON.stringify(defaults), nowIso())
        .run();
      row = await this.db.prepare('SELECT data, revision FROM admin_state WHERE id = 1').first();
    }
    if (!row) throw new Error('The admin storage could not be initialized.');
    const parsed = JSON.parse(row.data);
    const defaults = createCloudDefaultStore(this.env);
    this.data = { ...defaults, ...parsed };
    this.data.settings = { ...defaults.settings, ...(parsed.settings || {}) };
    if (!this.data.settings.storefrontUrl) this.data.settings.storefrontUrl = defaultStorefrontUrl(this.env);
    for (const key of ['products', 'inventoryLog', 'activityLog', 'publishingJobs', 'backups']) {
      if (!Array.isArray(this.data[key])) this.data[key] = [];
    }
    this.revision = Number(row.revision) || 0;
    this.initialized = true;
  }

  async save() {
    const payload = JSON.stringify(this.data);
    if (payload.length > 1_800_000) {
      throw new Error('The workspace data has grown too large for Cloudflare storage. Archive or delete old records, then try again.');
    }
    const result = await this.db
      .prepare('UPDATE admin_state SET data = ?, revision = revision + 1, updated_at = ? WHERE id = 1 AND revision = ?')
      .bind(payload, nowIso(), this.revision)
      .run();
    if (result && result.meta && result.meta.changes === 0) {
      throw new Error('The workspace was updated elsewhere. Reload the page and try again.');
    }
    this.revision += 1;
  }

  async deriveSecret(secret, saltHex, iterations) {
    const rounds = Number(iterations) || this.iterations;
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      textEncoder.encode(String(secret)),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: Buffer.from(saltHex, 'hex'), iterations: rounds, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(bits));
  }

  async verifySecret(secret, saltHex, expectedHex, iterations) {
    const actual = await this.deriveSecret(secret, saltHex, iterations);
    return constantTimeEqualHex(actual, expectedHex);
  }

  log(action, entityType, details = {}) {
    this.data.activityLog.unshift({
      id: randomUUID(),
      action,
      entityType,
      details,
      createdAt: nowIso(),
    });
    if (this.data.activityLog.length > 500) this.data.activityLog.length = 500;
  }

  async setupAdmin(username, password) {
    if (this.data.admin) throw new Error('An administrator account already exists.');
    const cleanName = String(username || '').trim();
    if (cleanName.length < 2 || cleanName.length > 60) throw new Error('Choose an administrator name between 2 and 60 characters.');
    if (typeof password !== 'string' || password.length < 12) throw new Error('Use a password with at least 12 characters.');
    const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const recoverySalt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const recoveryKey = createRecoveryKey();
    const passwordHash = await this.deriveSecret(password, salt, this.iterations);
    const recoveryHash = await this.deriveSecret(recoveryKey, recoverySalt, this.iterations);
    this.data.admin = {
      username: cleanName,
      salt,
      passwordHash,
      passwordAlgorithm: 'pbkdf2-sha256',
      passwordIterations: this.iterations,
      recoverySalt,
      recoveryHash,
      recoveryIterations: this.iterations,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: nowIso(),
    };
    this.log('Administrator created', 'security', { username: cleanName });
    await this.save();
    return { recoveryKey };
  }

  async verifyLogin(username, password) {
    const admin = this.data.admin;
    if (!admin) throw new Error('No administrator account has been configured.');
    const cleanName = String(username || '').trim();
    if (admin.lockedUntil && Date.parse(admin.lockedUntil) > Date.now()) {
      const minutes = Math.max(1, Math.ceil((Date.parse(admin.lockedUntil) - Date.now()) / 60000));
      throw new Error(`Too many attempts. Try again in ${minutes} minute(s).`);
    }
    const passwordMatches = admin.passwordAlgorithm === 'pbkdf2-sha256'
      ? await this.verifySecret(password, admin.salt, admin.passwordHash, admin.passwordIterations)
      : false;
    if (cleanName !== admin.username || !passwordMatches) {
      admin.failedAttempts = Number(admin.failedAttempts || 0) + 1;
      if (admin.failedAttempts >= 5) {
        admin.failedAttempts = 0;
        admin.lockedUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString();
        this.log('Administrator temporarily locked', 'security', { username: cleanName });
      }
      await this.save();
      throw new Error('The administrator name or password is incorrect.');
    }
    admin.failedAttempts = 0;
    admin.lockedUntil = null;
    await this.save();
    return { username: admin.username };
  }

  async recoverPassword(username, recoveryKey, newPassword) {
    const admin = this.data.admin;
    if (!admin) throw new Error('No administrator account has been configured.');
    const keyMatches = admin.recoveryIterations
      ? await this.verifySecret(recoveryKey, admin.recoverySalt, admin.recoveryHash, admin.recoveryIterations)
      : false;
    if (String(username || '').trim() !== admin.username || !keyMatches) {
      throw new Error('The recovery key or administrator name is incorrect.');
    }
    if (typeof newPassword !== 'string' || newPassword.length < 12) throw new Error('Use a new password with at least 12 characters.');
    const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const recoverySalt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const replacementKey = createRecoveryKey();
    const passwordHash = await this.deriveSecret(newPassword, salt, this.iterations);
    const recoveryHash = await this.deriveSecret(replacementKey, recoverySalt, this.iterations);
    admin.salt = salt;
    admin.passwordHash = passwordHash;
    admin.passwordAlgorithm = 'pbkdf2-sha256';
    admin.passwordIterations = this.iterations;
    admin.recoverySalt = recoverySalt;
    admin.recoveryHash = recoveryHash;
    admin.recoveryIterations = this.iterations;
    admin.failedAttempts = 0;
    admin.lockedUntil = null;
    this.log('Password recovered and recovery key rotated', 'security', { username: admin.username });
    await this.save();
    return { recoveryKey: replacementKey };
  }

  getPublicSettings() {
    const { storeName, storePhone, storeEmail, currency, lowStockThreshold, lockTimeoutMinutes, websiteRepository, storefrontUrl, autoPublish } = this.data.settings;
    return { storeName, storePhone, storeEmail, currency, lowStockThreshold, lockTimeoutMinutes, websiteRepository, storefrontUrl, autoPublish };
  }

  async updateSettings(patch = {}) {
    const next = { ...this.data.settings };
    if (patch.storeName !== undefined) {
      const value = String(patch.storeName).trim();
      if (!value || value.length > 100) throw new Error('Store name is required.');
      next.storeName = value;
    }
    if (patch.storePhone !== undefined) next.storePhone = String(patch.storePhone).trim().slice(0, 60);
    if (patch.storeEmail !== undefined) next.storeEmail = String(patch.storeEmail).trim().slice(0, 160);
    if (patch.currency !== undefined) next.currency = String(patch.currency).trim().toUpperCase().slice(0, 8) || 'KES';
    if (patch.lowStockThreshold !== undefined) {
      const value = Number(patch.lowStockThreshold);
      if (!Number.isInteger(value) || value < 0 || value > 10000) throw new Error('Low-stock threshold must be a whole number between 0 and 10,000.');
      next.lowStockThreshold = value;
    }
    if (patch.lockTimeoutMinutes !== undefined) {
      const value = Number(patch.lockTimeoutMinutes);
      if (!Number.isInteger(value) || value < 1 || value > 1440) throw new Error('Lock timeout must be between 1 and 1,440 minutes.');
      next.lockTimeoutMinutes = value;
    }
    if (patch.websiteRepository !== undefined) next.websiteRepository = String(patch.websiteRepository).trim().slice(0, 500);
    if (patch.storefrontUrl !== undefined) {
      const value = String(patch.storefrontUrl).trim();
      if (value && !/^https?:\/\//i.test(value)) throw new Error('The public storefront URL must start with http or https.');
      next.storefrontUrl = value.slice(0, 500);
    }
    if (patch.autoPublish !== undefined) next.autoPublish = Boolean(patch.autoPublish);
    this.data.settings = next;
    this.log('Settings updated', 'settings', { keys: Object.keys(patch) });
    await this.save();
    return this.getPublicSettings();
  }

  publicProduct(product) {
    return {
      ...product,
      images: (product.images || []).map((image) => ({
        ...image,
        url: `/media/${encodeURIComponent(product.id)}/${encodeURIComponent(image.fileName)}`,
      })),
    };
  }

  listProducts() {
    return [...this.data.products]
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '') || String(b.id).localeCompare(String(a.id)))
      .map((product) => this.publicProduct(product));
  }

  getProduct(id) {
    const product = this.data.products.find((item) => item.id === id);
    if (!product) throw new Error('Product not found.');
    return this.publicProduct(product);
  }

  async saveProduct(input) {
    const existing = input?.id ? this.data.products.find((item) => item.id === input.id) : null;
    const requestedId = typeof input?.id === 'string' ? input.id.trim() : '';
    if (requestedId && !/^[A-Za-z0-9_-]{1,100}$/.test(requestedId)) throw new Error('Product identifier is invalid.');
    const id = existing?.id || requestedId || randomUUID();
    const validated = validateProductInput(input, id, existing, this.data.products);
    const existingImages = new Map((existing?.images || []).map((image) => [image.id, image]));
    const keptImages = [];
    const newKeys = [];
    for (const image of validated.images) {
      if (image.id) {
        keptImages.push(existingImages.get(image.id));
        continue;
      }
      const { bytes, extension } = decodeImageDataUrl(image.dataUrl, image.mimeType);
      const imageId = randomUUID();
      const fileName = `${imageId}.${extension}`;
      const key = mediaKey(id, fileName);
      await this.kv.put(key, toArrayBuffer(bytes), { metadata: { contentType: image.mimeType } });
      newKeys.push(key);
      keptImages.push({
        id: imageId,
        fileName,
        mimeType: image.mimeType,
        size: bytes.length,
        focalPoint: '50% 50%',
      });
    }
    const removedImages = (existing?.images || []).filter((image) => !keptImages.some((kept) => kept && kept.id === image.id));
    const timestamp = nowIso();
    const product = {
      id,
      ...validated,
      images: keptImages,
      createdAt: existing?.createdAt || timestamp,
      updatedAt: timestamp,
      publishedAt: validated.status === 'published' ? (existing?.publishedAt || timestamp) : (existing?.publishedAt || null),
    };
    if (existing) {
      const index = this.data.products.findIndex((item) => item.id === id);
      this.data.products[index] = product;
    } else {
      this.data.products.push(product);
    }
    this.log(existing ? 'Product updated' : 'Product created', 'product', { id, name: product.name, status: product.status });
    try {
      await this.save();
    } catch (error) {
      for (const key of newKeys) await this.kv.delete(key).catch(() => {});
      throw error;
    }
    for (const image of removedImages) {
      await this.kv.delete(mediaKey(id, image.fileName)).catch(() => {});
    }
    return this.publicProduct(product);
  }

  async archiveProduct(id) {
    const product = this.data.products.find((item) => item.id === id);
    if (!product) throw new Error('Product not found.');
    product.status = 'archived';
    product.updatedAt = nowIso();
    this.log('Product archived', 'product', { id, name: product.name });
    await this.save();
    return this.publicProduct(product);
  }

  async deleteProduct(id) {
    const product = this.data.products.find((item) => item.id === id);
    if (!product) throw new Error('Product not found.');
    if (product.status !== 'archived') throw new Error('Archive a product before deleting it permanently.');
    this.data.products = this.data.products.filter((item) => item.id !== id);
    this.log('Product deleted', 'product', { id, name: product.name });
    await this.save();
    await deleteKvPrefix(this.kv, `media:${id}/`).catch(() => {});
    return { id };
  }

  async adjustStock(id, delta, reason) {
    const product = this.data.products.find((item) => item.id === id);
    if (!product) throw new Error('Product not found.');
    const change = Number(delta);
    if (!Number.isInteger(change) || change === 0) throw new Error('Stock change must be a non-zero whole number.');
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) throw new Error('Add a reason for the stock adjustment.');
    const nextStock = product.stock + change;
    if (nextStock < 0) throw new Error('Stock cannot go below zero.');
    product.stock = nextStock;
    product.updatedAt = nowIso();
    this.data.inventoryLog.unshift({
      id: randomUUID(),
      productId: product.id,
      productName: product.name,
      change,
      reason: cleanReason.slice(0, 200),
      stockAfter: nextStock,
      createdAt: nowIso(),
    });
    if (this.data.inventoryLog.length > 1000) this.data.inventoryLog.length = 1000;
    this.log('Stock adjusted', 'inventory', { id: product.id, name: product.name, change, stockAfter: nextStock });
    await this.save();
    return this.publicProduct(product);
  }

  async readProductImage(productId, fileName) {
    const bytes = await this.kv.get(mediaKey(productId, fileName), 'arrayBuffer');
    if (!bytes) throw new Error(`Image file missing for product ${productId}.`);
    return Buffer.from(bytes);
  }

  async buildExport() {
    const generatedAt = nowIso();
    const products = [];
    for (const product of this.data.products) {
      const images = [];
      for (const image of product.images || []) {
        const file = await this.readProductImage(product.id, image.fileName);
        images.push({
          mime_type: image.mimeType,
          data_url: `data:${image.mimeType};base64,${file.toString('base64')}`,
        });
      }
      products.push({
        id: product.id,
        name: product.name,
        description: product.description || '',
        sku: product.sku,
        category: product.category,
        collection: product.collection || '',
        target_audience: product.targetAudience,
        price: product.price,
        previous_price: product.previousPrice,
        is_sale: product.isSale,
        featured: product.featured,
        is_new: product.isNew,
        stock: product.stock,
        sizes: product.sizes || '',
        colours: product.colours || '',
        tags: product.tags || '',
        status: product.status,
        created_at: product.createdAt,
        updated_at: product.updatedAt,
        published_at: product.publishedAt,
        images,
      });
    }
    return { format_version: 1, generated_at: generatedAt, products };
  }

  async importCatalogue(catalogExport) {
    if (!catalogExport || catalogExport.format_version !== 1 || !Array.isArray(catalogExport.products)) {
      throw new Error('Unsupported catalogue export format.');
    }
    let imported = 0;
    let skipped = 0;
    let datesChanged = false;
    for (const item of catalogExport.products) {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
        skipped += 1;
        continue;
      }
      if (this.data.products.some((product) => product.id === item.id)) {
        skipped += 1;
        continue;
      }
      const images = [];
      for (const image of Array.isArray(item.images) ? item.images : []) {
        if (image?.data_url && image?.mime_type) {
          images.push({ mimeType: image.mime_type, dataUrl: image.data_url });
        }
      }
      await this.saveProduct({
        id: item.id,
        name: item.name,
        description: item.description,
        sku: item.sku,
        category: item.category,
        collection: item.collection,
        targetAudience: item.target_audience,
        price: item.price,
        previousPrice: item.previous_price,
        isSale: item.is_sale,
        featured: item.featured,
        isNew: item.is_new,
        stock: item.stock,
        sizes: item.sizes,
        colours: item.colours,
        tags: item.tags,
        status: item.status,
        images,
      });
      const created = this.data.products.find((product) => product.id === item.id);
      if (created && typeof item.created_at === 'string' && Number.isFinite(Date.parse(item.created_at))) {
        created.createdAt = item.created_at;
        datesChanged = true;
      }
      imported += 1;
    }
    if (imported) {
      this.log('Catalogue imported', 'publishing', { imported, skipped });
      if (datesChanged) await this.save();
    }
    return { imported, skipped };
  }

  listPublishingJobs() {
    return [...this.data.publishingJobs].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  recordPublishingJob(job) {
    this.data.publishingJobs.unshift({
      id: randomUUID(),
      createdAt: nowIso(),
      ...job,
    });
    if (this.data.publishingJobs.length > 50) this.data.publishingJobs.length = 50;
  }

  async publishCatalogue(mode = 'prepare') {
    const jobBase = { mode, websiteRoot: 'Cloudflare' };
    try {
      if (!this.catalogKv) throw new Error('Cloud publishing is not configured for this admin worker.');
      const catalogExport = await this.buildExport();
      const result = await buildPublishedCatalogue(catalogExport);
      const publishedCount = result.published.length;
      if (mode === 'prepare') {
        const job = {
          ...jobBase,
          status: 'prepared',
          catalogVersion: result.manifest.version,
          message: `Validated ${publishedCount} published product(s). Publish to make them live on the storefront.`,
        };
        this.recordPublishingJob(job);
        await this.save();
        return { job, exportPath: null };
      }

      const previousIndexRaw = await this.catalogKv.get('catalog:image-index');
      let previousIndex = [];
      if (previousIndexRaw) {
        try {
          const parsed = JSON.parse(previousIndexRaw);
          if (Array.isArray(parsed)) previousIndex = parsed.filter((name) => typeof name === 'string');
        } catch {
          previousIndex = [];
        }
      }
      const imageNames = [];
      for (const [fileName, image] of result.images) {
        await this.catalogKv.put(`image:${fileName}`, JSON.stringify({
          mimeType: image.mimeType,
          data: Buffer.from(image.bytes).toString('base64'),
        }));
        imageNames.push(fileName);
      }
      await this.catalogKv.put('catalog:published', result.jsonOutput);
      await this.catalogKv.put('catalog:manifest', result.manifestOutput);
      await this.catalogKv.put('catalog:image-index', JSON.stringify(imageNames));
      for (const oldName of previousIndex) {
        if (!result.images.has(oldName)) await this.catalogKv.delete(`image:${oldName}`).catch(() => {});
      }

      const version = result.manifest.version;
      const job = {
        ...jobBase,
        status: 'published',
        catalogVersion: version,
        message: `Published ${publishedCount} product(s) to the live storefront. Cloudflare is propagating the new catalogue (version ${version.slice(0, 8)}); it usually appears within a minute.`,
      };
      this.recordPublishingJob(job);
      this.log('Catalogue published', 'publishing', { catalogVersion: version });
      await this.save();
      return { job, exportPath: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.recordPublishingJob({ ...jobBase, status: 'failed', message });
      await this.save();
      throw error;
    }
  }

  async autoPublishAfterChange() {
    if (!this.data.settings.autoPublish) {
      return { attempted: false, ok: true, message: '' };
    }
    try {
      const result = await this.publishCatalogue('push');
      return { attempted: true, ok: true, message: result.job.message };
    } catch (error) {
      return { attempted: true, ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  async listBackups() {
    return [...this.data.backups].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async createBackup(passphrase) {
    if (typeof passphrase !== 'string' || passphrase.length < 8) throw new Error('Use a backup passphrase with at least 8 characters.');
    const images = {};
    for (const product of this.data.products) {
      for (const image of product.images || []) {
        try {
          const bytes = await this.readProductImage(product.id, image.fileName);
          images[product.id] ||= {};
          images[product.id][image.fileName] = { mimeType: image.mimeType, data: bytes.toString('base64') };
        } catch {
          // Skip missing image files; the catalogue metadata is still preserved.
        }
      }
    }
    const payload = {
      format: 'dioc-admin-backup',
      version: 1,
      createdAt: nowIso(),
      store: this.data,
      images,
    };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const iterations = this.iterations;
    const keyMaterial = await crypto.subtle.importKey('raw', textEncoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, textEncoder.encode(JSON.stringify(payload))));
    const ciphertext = encrypted.subarray(0, encrypted.length - 16);
    const tag = encrypted.subarray(encrypted.length - 16);
    const fileName = `dioc-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.diocbackup`;
    const file = {
      format: 'dioc-admin-backup',
      version: 1,
      algorithm: 'aes-256-gcm',
      kdf: BACKUP_KDF,
      iterations,
      salt: bytesToHex(salt),
      iv: bytesToHex(iv),
      tag: bytesToHex(tag),
      ciphertext: Buffer.from(ciphertext).toString('base64'),
    };
    const content = JSON.stringify(file, null, 2);
    if (Buffer.byteLength(content) > MAX_BACKUP_BYTES) {
      throw new Error('This backup is larger than the 24 MB Cloudflare storage limit. Remove some product images or use JSON export instead.');
    }
    await this.kv.put(`backup:${fileName}`, content);
    const createdAt = nowIso();
    this.data.backups.unshift({ fileName, size: Buffer.byteLength(content), createdAt });
    this.log('Encrypted backup created', 'backup', { fileName });
    await this.save();
    return { fileName };
  }

  async restoreBackup(fileName, passphrase) {
    assertPlainFileName(fileName);
    if (!fileName.endsWith('.diocbackup')) throw new Error('Choose a .diocbackup file.');
    if (typeof passphrase !== 'string' || !passphrase) throw new Error('Enter the backup passphrase.');
    const raw = await this.kv.get(`backup:${fileName}`);
    if (!raw) throw new Error('Backup not found.');
    let file;
    try {
      file = JSON.parse(raw);
    } catch {
      throw new Error('This is not a supported DIOC admin backup.');
    }
    if (file?.format !== 'dioc-admin-backup' || file?.version !== 1) throw new Error('This is not a supported DIOC admin backup.');
    if (file.kdf !== BACKUP_KDF) {
      throw new Error('This backup was created with the desktop admin format. Restore it in the desktop admin or create a new backup here.');
    }
    let payload;
    try {
      const salt = Buffer.from(file.salt, 'hex');
      const iv = Buffer.from(file.iv, 'hex');
      const tag = Buffer.from(file.tag, 'hex');
      const ciphertext = Buffer.from(file.ciphertext, 'base64');
      const iterations = Number(file.iterations) || PBKDF2_ITERATIONS;
      const keyMaterial = await crypto.subtle.importKey('raw', textEncoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
      );
      const plaintext = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, Buffer.concat([ciphertext, tag]))).toString('utf8');
      payload = JSON.parse(plaintext);
    } catch {
      throw new Error('The backup passphrase is incorrect or the file is damaged.');
    }
    if (payload?.format !== 'dioc-admin-backup' || payload?.version !== 1 || !payload.store || !payload.store.admin) {
      throw new Error('The backup contents are invalid.');
    }
    const currentBackups = this.data.backups;
    await deleteKvPrefix(this.kv, 'media:');
    for (const [productId, productImages] of Object.entries(payload.images || {})) {
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(productId)) continue;
      for (const [imageName, image] of Object.entries(productImages || {})) {
        try {
          assertPlainFileName(imageName);
        } catch {
          continue;
        }
        const bytes = Buffer.from(String(image?.data || ''), 'base64');
        const mimeType = image?.mimeType || contentTypeForFileName(imageName);
        await this.kv.put(mediaKey(productId, imageName), toArrayBuffer(bytes), { metadata: { contentType: mimeType } });
      }
    }
    const defaults = createCloudDefaultStore(this.env);
    const restored = { ...defaults, ...payload.store };
    restored.settings = { ...defaults.settings, ...(restored.settings || {}) };
    for (const keyName of ['products', 'inventoryLog', 'activityLog', 'publishingJobs', 'backups']) {
      if (!Array.isArray(restored[keyName])) restored[keyName] = [];
    }
    restored.backups = currentBackups;
    this.data = restored;
    this.log('Backup restored', 'backup', { fileName });
    await this.save();
    await this.db.prepare('DELETE FROM admin_sessions').run();
    return { products: this.data.products.length, fileName };
  }

  getDashboard() {
    const products = this.data.products;
    const threshold = Number(this.data.settings.lowStockThreshold ?? 3);
    const published = products.filter((product) => product.status === 'published');
    return {
      totalProducts: products.length,
      publishedProducts: published.length,
      draftProducts: products.filter((product) => product.status === 'draft').length,
      archivedProducts: products.filter((product) => product.status === 'archived').length,
      totalStock: products.reduce((sum, product) => sum + Number(product.stock || 0), 0),
      lowStock: products.filter((product) => product.status !== 'archived' && Number(product.stock || 0) <= threshold).length,
      inventoryEvents: this.data.inventoryLog.length,
      lastPublishingJob: this.listPublishingJobs()[0] || null,
      recentActivity: this.data.activityLog.slice(0, 8),
    };
  }

  getInventoryLog() {
    return [...this.data.inventoryLog];
  }

  getActivityLog() {
    return [...this.data.activityLog];
  }
}
