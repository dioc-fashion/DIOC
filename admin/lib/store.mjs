import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES_PER_PRODUCT = 12;
const AUDIENCES = new Set(['men', 'women', 'boys', 'girls', 'unisex_kids', 'unisex']);
const STATUSES = new Set(['draft', 'published', 'archived']);
const MIME_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);
const ALLOWED_GENERATED_PATHS = [
  'lib/published-catalog.json',
  'lib/published-catalog.ts',
  'lib/published-catalog.manifest.json',
  'public/catalog-images',
];
const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(adminRoot, '..');
const DEFAULT_STOREFRONT_URL = 'https://dioc-storefront.dominicnjoroge079.workers.dev';

export function defaultDataDir() {
  if (process.env.DIOC_ADMIN_DATA_DIR) return path.resolve(process.env.DIOC_ADMIN_DATA_DIR);
  const base = process.env.APPDATA || path.join(os.homedir(), '.config');
  return path.join(base, 'DIOC', 'Studio');
}

function detectWebsiteRepository() {
  if (process.env.DIOC_ADMIN_WEBSITE_REPO) return path.resolve(process.env.DIOC_ADMIN_WEBSITE_REPO);
  const candidate = path.join(projectRoot, 'DIOC-cloudflare-deploy');
  if (
    existsSync(path.join(candidate, '.git'))
    && existsSync(path.join(candidate, 'admin', 'publish-local-catalog.mjs'))
    && existsSync(path.join(candidate, 'package.json'))
  ) {
    return candidate;
  }
  return '';
}

function defaultStorefrontUrl() {
  return process.env.DIOC_ADMIN_STOREFRONT_URL || DEFAULT_STOREFRONT_URL;
}

function nowIso() {
  return new Date().toISOString();
}

function slug(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function splitList(value) {
  return typeof value === 'string'
    ? [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]
    : [];
}

function hashSecret(secret, saltHex) {
  return scryptSync(String(secret), Buffer.from(saltHex, 'hex'), 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  }).toString('hex');
}

function verifySecret(secret, saltHex, expectedHex) {
  const actual = Buffer.from(hashSecret(secret, saltHex), 'hex');
  const expected = Buffer.from(String(expectedHex || ''), 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function createRecoveryKey() {
  return randomBytes(15).toString('hex').toUpperCase().match(/.{1,5}/g).join('-');
}

function createDefaultStore() {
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
      websiteRepository: detectWebsiteRepository(),
      storefrontUrl: defaultStorefrontUrl(),
      autoPublish: false,
    },
    products: [],
    inventoryLog: [],
    activityLog: [],
    publishingJobs: [],
  };
}

function decodeImageDataUrl(dataUrl, declaredMime) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl || ''));
  if (!match || match[1] !== declaredMime || !MIME_EXTENSIONS.has(match[1])) {
    throw new Error('An uploaded image is not a valid JPEG, PNG or WebP data URL.');
  }
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString('base64') !== match[2]) {
    throw new Error('An uploaded image is empty or exceeds the 10 MB limit.');
  }
  const validSignature = declaredMime === 'image/jpeg'
    ? bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : declaredMime === 'image/png'
      ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      : bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) throw new Error('An uploaded image does not match its declared format.');
  return { bytes, extension: MIME_EXTENSIONS.get(declaredMime) };
}

function runFile(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { windowsHide: true, maxBuffer: 20 * 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

function assertPlainFileName(name) {
  if (!name || name !== path.basename(name) || name.includes('..') || /[\\/]/.test(name)) {
    throw new Error('Invalid file name.');
  }
}

export class AdminStore {
  constructor(dataDir = defaultDataDir(), options = {}) {
    this.dataDir = path.resolve(dataDir);
    this.storePath = path.join(this.dataDir, 'store.json');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.exportsDir = path.join(this.dataDir, 'exports');
    this.backupsDir = path.join(this.dataDir, 'backups');
    this.deployToCloudflareImpl = typeof options.deployToCloudflare === 'function' ? options.deployToCloudflare : null;
    this.data = createDefaultStore();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    await fs.mkdir(this.uploadsDir, { recursive: true });
    await fs.mkdir(this.exportsDir, { recursive: true });
    await fs.mkdir(this.backupsDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.storePath, 'utf8');
      const parsed = JSON.parse(raw);
      const defaults = createDefaultStore();
      this.data = { ...defaults, ...parsed };
      this.data.settings = { ...defaults.settings, ...(parsed.settings || {}) };
      let settingsUpgraded = false;
      if (!this.data.settings.websiteRepository) {
        const detected = detectWebsiteRepository();
        if (detected) {
          this.data.settings.websiteRepository = detected;
          settingsUpgraded = true;
        }
      }
      if (!this.data.settings.storefrontUrl) {
        this.data.settings.storefrontUrl = defaultStorefrontUrl();
        settingsUpgraded = true;
      }
      if (settingsUpgraded) await this.save();
      for (const key of ['products', 'inventoryLog', 'activityLog', 'publishingJobs']) {
        if (!Array.isArray(this.data[key])) this.data[key] = [];
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await this.save();
    }
    this.initialized = true;
  }

  async save() {
    await fs.mkdir(this.dataDir, { recursive: true });
    const temp = `${this.storePath}.${process.pid}.tmp`;
    await fs.writeFile(temp, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8');
    try {
      await fs.rename(temp, this.storePath);
    } catch (error) {
      if (error.code !== 'EPERM' && error.code !== 'EEXIST') throw error;
      await fs.unlink(this.storePath).catch(() => {});
      await fs.rename(temp, this.storePath);
    }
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
    const salt = randomBytes(16).toString('hex');
    const recoverySalt = randomBytes(16).toString('hex');
    const recoveryKey = createRecoveryKey();
    this.data.admin = {
      username: cleanName,
      salt,
      passwordHash: hashSecret(password, salt),
      recoverySalt,
      recoveryHash: hashSecret(recoveryKey, recoverySalt),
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
    if (cleanName !== admin.username || !verifySecret(password, admin.salt, admin.passwordHash)) {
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
    if (String(username || '').trim() !== admin.username || !verifySecret(recoveryKey, admin.recoverySalt, admin.recoveryHash)) {
      throw new Error('The recovery key or administrator name is incorrect.');
    }
    if (typeof newPassword !== 'string' || newPassword.length < 12) throw new Error('Use a new password with at least 12 characters.');
    const salt = randomBytes(16).toString('hex');
    const recoverySalt = randomBytes(16).toString('hex');
    const replacementKey = createRecoveryKey();
    admin.salt = salt;
    admin.passwordHash = hashSecret(newPassword, salt);
    admin.recoverySalt = recoverySalt;
    admin.recoveryHash = hashSecret(replacementKey, recoverySalt);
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
      if (value && !/^https?:\/\//i.test(value)) throw new Error('The public storefront URL must start with http:// or https://.');
      next.storefrontUrl = value.slice(0, 500);
    }
    if (patch.autoPublish !== undefined) next.autoPublish = Boolean(patch.autoPublish);
    this.data.settings = next;
    this.log('Settings updated', 'settings', { keys: Object.keys(patch) });
    await this.save();
    return this.getPublicSettings();
  }

  productImagePath(productId, fileName) {
    assertPlainFileName(fileName);
    return path.join(this.uploadsDir, productId, fileName);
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

  validateProduct(input, productId, existing) {
    if (!input || typeof input !== 'object') throw new Error('Product details are required.');
    const name = String(input.name || '').trim();
    if (!name) throw new Error('Product name is required.');
    if (name.length > 200) throw new Error('Product name is too long.');
    const category = String(input.category || '').trim();
    if (!category) throw new Error('Category is required.');
    const targetAudience = String(input.targetAudience || 'unisex').trim().toLowerCase();
    if (!AUDIENCES.has(targetAudience)) throw new Error('Choose a valid target audience.');
    const status = String(input.status || 'draft').trim().toLowerCase();
    if (!STATUSES.has(status)) throw new Error('Choose a valid publication status.');
    const price = Number(input.price);
    if (!Number.isFinite(price) || price < 0 || price > 100000000) throw new Error('Enter a valid price.');
    const isSale = Boolean(input.isSale);
    let previousPrice = input.previousPrice === null || input.previousPrice === undefined || input.previousPrice === ''
      ? null
      : Number(input.previousPrice);
    if (previousPrice !== null && (!Number.isFinite(previousPrice) || previousPrice < 0 || previousPrice > 100000000)) {
      throw new Error('Enter a valid previous price.');
    }
    if (isSale && (previousPrice === null || previousPrice <= price)) {
      throw new Error('A sale item needs a previous price higher than the current price.');
    }
    if (!isSale) previousPrice = null;
    const stock = Number(input.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 10000000) throw new Error('Stock must be a whole number of zero or more.');
    const skuInput = String(input.sku || '').trim();
    const sku = skuInput || `DIOC-${productId.slice(0, 6).toUpperCase()}`;
    if (sku.length > 100) throw new Error('SKU is too long.');
    const duplicateSku = this.data.products.find((item) => item.id !== productId && String(item.sku || '').toLowerCase() === sku.toLowerCase());
    if (duplicateSku) throw new Error(`SKU "${sku}" is already used by "${duplicateSku.name}".`);
    const images = Array.isArray(input.images) ? input.images : [];
    if (images.length > MAX_IMAGES_PER_PRODUCT) throw new Error(`A product can have at most ${MAX_IMAGES_PER_PRODUCT} images.`);
    const existingImages = new Map((existing?.images || []).map((image) => [image.id, image]));
    for (const image of images) {
      if (image && typeof image === 'object' && image.id) {
        if (!existingImages.has(image.id)) throw new Error('An existing product image could not be found.');
      } else if (image && typeof image === 'object' && image.dataUrl) {
        decodeImageDataUrl(image.dataUrl, image.mimeType);
      } else {
        throw new Error('An image is missing its data.');
      }
    }
    return {
      name,
      description: String(input.description || '').trim().slice(0, 20000),
      sku,
      category: category.slice(0, 120),
      collection: String(input.collection || '').trim().slice(0, 120),
      targetAudience,
      price,
      previousPrice,
      stock,
      sizes: String(input.sizes || '').trim().slice(0, 500),
      colours: String(input.colours || '').trim().slice(0, 500),
      tags: String(input.tags || '').trim().slice(0, 500),
      featured: Boolean(input.featured),
      isNew: Boolean(input.isNew),
      isSale,
      status,
      images,
    };
  }

  async saveProduct(input) {
    const existing = input?.id ? this.data.products.find((item) => item.id === input.id) : null;
    const requestedId = typeof input?.id === 'string' ? input.id.trim() : '';
    if (requestedId && !/^[A-Za-z0-9_-]{1,100}$/.test(requestedId)) throw new Error('Product identifier is invalid.');
    const id = existing?.id || requestedId || randomUUID();
    const validated = this.validateProduct(input, id, existing);
    const existingImages = new Map((existing?.images || []).map((image) => [image.id, image]));
    const keptImages = [];
    const newFiles = [];
    for (const image of validated.images) {
      if (image.id) {
        keptImages.push(existingImages.get(image.id));
        continue;
      }
      const { bytes, extension } = decodeImageDataUrl(image.dataUrl, image.mimeType);
      const imageId = randomUUID();
      const fileName = `${imageId}.${extension}`;
      const targetDir = path.join(this.uploadsDir, id);
      await fs.mkdir(targetDir, { recursive: true });
      await fs.writeFile(path.join(targetDir, fileName), bytes);
      newFiles.push(path.join(targetDir, fileName));
      keptImages.push({
        id: imageId,
        fileName,
        mimeType: image.mimeType,
        size: bytes.length,
        focalPoint: '50% 50%',
      });
    }
    const removedImages = (existing?.images || []).filter((image) => !keptImages.some((kept) => kept.id === image.id));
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
      for (const file of newFiles) await fs.unlink(file).catch(() => {});
      throw error;
    }
    for (const image of removedImages) {
      await fs.unlink(path.join(this.uploadsDir, id, image.fileName)).catch(() => {});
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
    await fs.rm(path.join(this.uploadsDir, id), { recursive: true, force: true }).catch(() => {});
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

  async buildExport() {
    const generatedAt = nowIso();
    const products = [];
    for (const product of this.data.products) {
      const images = [];
      for (const image of product.images || []) {
        const file = await fs.readFile(this.productImagePath(product.id, image.fileName));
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

  async exportCatalogueToFile() {
    const catalogExport = await this.buildExport();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const exportPath = path.join(this.exportsDir, `dioc-products-${stamp}.json`);
    await fs.writeFile(exportPath, `${JSON.stringify(catalogExport, null, 2)}\n`, 'utf8');
    return { exportPath, catalogExport };
  }

  async importCatalogue(catalogExport) {
    if (!catalogExport || catalogExport.format_version !== 1 || !Array.isArray(catalogExport.products)) {
      throw new Error('Unsupported catalogue export format.');
    }
    let imported = 0;
    let skipped = 0;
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
      }
      imported += 1;
    }
    if (imported) {
      this.log('Catalogue imported', 'publishing', { imported, skipped });
      await this.save();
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

  async assertRepositoryReady(repo) {
    if (!repo) throw new Error('Set the website repository path in Settings first.');
    const resolved = path.resolve(repo);
    if (!existsSync(resolved)) throw new Error(`The website repository path does not exist: ${resolved}`);
    const scriptPath = path.join(resolved, 'admin', 'publish-local-catalog.mjs');
    if (!existsSync(scriptPath)) throw new Error('The website repository does not contain admin/publish-local-catalog.mjs.');
    try {
      const inside = await runFile('git', ['-C', resolved, 'rev-parse', '--is-inside-work-tree']);
      if (inside.stdout.trim() !== 'true') throw new Error('Not a git repository.');
    } catch {
      throw new Error('The website repository path is not a valid Git checkout.');
    }
    const status = await runFile('git', ['-C', resolved, 'status', '--porcelain', '--untracked-files=all']);
    const unexpected = status.stdout
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => line.trimEnd())
      .filter((line) => {
        const file = line.slice(3).replace(/^"|"$/g, '').replace(/\\/g, '/');
        return !ALLOWED_GENERATED_PATHS.some((allowed) => file === allowed || file.startsWith(`${allowed}/`));
      });
    if (unexpected.length) {
      throw new Error(`Commit or stash unrelated changes in the website repository before publishing: ${unexpected[0]}`);
    }
    return { resolved, scriptPath };
  }

  async deployStorefront(resolved) {
    if (this.deployToCloudflareImpl) {
      return this.deployToCloudflareImpl(resolved, this.data.settings.storefrontUrl);
    }
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    let lastMessage = '';
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const result = await runFile(npmCommand, ['run', 'cf:deploy'], {
          cwd: resolved,
          shell: process.platform === 'win32',
          timeout: 30 * 60 * 1000,
        });
        const output = `${result.stdout || ''}\n${result.stderr || ''}`;
        const versionMatch = /Current Version ID:\s*([0-9a-f-]+)/i.exec(output);
        const versionId = versionMatch ? versionMatch[1] : null;
        return {
          versionId,
          message: versionId ? `Deployed to Cloudflare (version ${versionId}).` : 'Deployed to Cloudflare.',
        };
      } catch (error) {
        const output = `${error.stdout || ''}\n${error.stderr || ''}`.trim();
        lastMessage = output || (error instanceof Error ? error.message : String(error));
        const authIssue = /Authentication error|code:\s*10000/i.test(lastMessage);
        if (attempt < 2 && authIssue) continue;
        const hint = authIssue ? ' Cloudflare authentication failed — run "npx wrangler login" in a terminal, then retry.' : '';
        throw new Error(`Cloudflare deployment failed.${hint} ${lastMessage.slice(-600)}`.trim());
      }
    }
    throw new Error(`Cloudflare deployment failed. ${lastMessage.slice(-600)}`.trim());
  }

  async publishCatalogue(mode = 'prepare') {
    const repo = this.data.settings.websiteRepository;
    let jobBase = { mode, websiteRoot: repo || '' };
    try {
      const { resolved, scriptPath } = await this.assertRepositoryReady(repo);
      const { exportPath, catalogExport } = await this.exportCatalogueToFile();
      await runFile(process.execPath, [scriptPath, exportPath], { cwd: resolved });
      const publishedCount = catalogExport.products.filter((product) => product.status === 'published').length;
      if (mode === 'prepare') {
        const job = {
          ...jobBase,
          websiteRoot: resolved,
          status: 'prepared',
          message: `Prepared ${publishedCount} published product(s). Review the snapshot, then publish to the storefront.`,
        };
        this.recordPublishingJob(job);
        await this.save();
        return { job, exportPath };
      }
      const paths = [
        'lib/published-catalog.json',
        'lib/published-catalog.ts',
        'lib/published-catalog.manifest.json',
        'public/catalog-images',
      ];
      await runFile('git', ['-C', resolved, 'add', '--', ...paths]);
      let hasChanges = true;
      try {
        await runFile('git', ['-C', resolved, 'diff', '--cached', '--quiet']);
        hasChanges = false;
      } catch (error) {
        if (error.code !== 1) throw error;
      }
      let commitHash = null;
      if (hasChanges) {
        await runFile('git', ['-C', resolved, 'commit', '-m', 'Publish DIOC catalogue snapshot']);
        const commit = await runFile('git', ['-C', resolved, 'rev-parse', 'HEAD']);
        commitHash = commit.stdout.trim();
        try {
          await runFile('git', ['-C', resolved, 'push']);
        } catch {
          await runFile('git', ['-C', resolved, 'push', '-u', 'origin', 'HEAD']);
        }
      }
      const deploy = await this.deployStorefront(resolved);
      const job = {
        ...jobBase,
        websiteRoot: resolved,
        status: 'published',
        commitHash,
        cloudflareVersionId: deploy.versionId || null,
        message: hasChanges
          ? `Published ${publishedCount} product(s), pushed the snapshot and deployed the storefront. ${deploy.message}`
          : `The catalogue snapshot is already up to date. ${deploy.message}`,
      };
      this.recordPublishingJob(job);
      this.log('Catalogue published', 'publishing', { commitHash, websiteRoot: resolved, cloudflareVersionId: job.cloudflareVersionId });
      await this.save();
      return { job, exportPath };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.recordPublishingJob({ ...jobBase, status: 'failed', message });
      await this.save();
      throw error;
    }
  }

  async autoPublishAfterChange() {
    if (!this.data.settings.autoPublish || !this.data.settings.websiteRepository) {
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
    const entries = await fs.readdir(this.backupsDir, { withFileTypes: true }).catch(() => []);
    const backups = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.diocbackup')) continue;
      const stat = await fs.stat(path.join(this.backupsDir, entry.name));
      backups.push({ fileName: entry.name, size: stat.size, createdAt: stat.birthtime.toISOString() });
    }
    return backups.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async createBackup(passphrase) {
    if (typeof passphrase !== 'string' || passphrase.length < 8) throw new Error('Use a backup passphrase with at least 8 characters.');
    const images = {};
    for (const product of this.data.products) {
      for (const image of product.images || []) {
        try {
          const bytes = await fs.readFile(this.productImagePath(product.id, image.fileName));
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
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const fileName = `dioc-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.diocbackup`;
    const file = {
      format: 'dioc-admin-backup',
      version: 1,
      algorithm: 'aes-256-gcm',
      kdf: 'scrypt',
      salt: salt.toString('hex'),
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      ciphertext: ciphertext.toString('base64'),
    };
    await fs.writeFile(path.join(this.backupsDir, fileName), JSON.stringify(file, null, 2), 'utf8');
    this.log('Encrypted backup created', 'backup', { fileName });
    await this.save();
    return { fileName };
  }

  async restoreBackup(fileName, passphrase) {
    assertPlainFileName(fileName);
    if (!fileName.endsWith('.diocbackup')) throw new Error('Choose a .diocbackup file.');
    if (typeof passphrase !== 'string' || !passphrase) throw new Error('Enter the backup passphrase.');
    const file = JSON.parse(await fs.readFile(path.join(this.backupsDir, fileName), 'utf8'));
    if (file?.format !== 'dioc-admin-backup' || file?.version !== 1) throw new Error('This is not a supported DIOC admin backup.');
    const salt = Buffer.from(file.salt, 'hex');
    const iv = Buffer.from(file.iv, 'hex');
    const tag = Buffer.from(file.tag, 'hex');
    const key = scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let payload;
    try {
      const plaintext = Buffer.concat([decipher.update(Buffer.from(file.ciphertext, 'base64')), decipher.final()]).toString('utf8');
      payload = JSON.parse(plaintext);
    } catch {
      throw new Error('The backup passphrase is incorrect or the file is damaged.');
    }
    if (payload?.format !== 'dioc-admin-backup' || payload?.version !== 1 || !payload.store || !payload.store.admin) {
      throw new Error('The backup contents are invalid.');
    }
    const restored = { ...createDefaultStore(), ...payload.store };
    restored.settings = { ...createDefaultStore().settings, ...(restored.settings || {}) };
    for (const keyName of ['products', 'inventoryLog', 'activityLog', 'publishingJobs']) {
      if (!Array.isArray(restored[keyName])) restored[keyName] = [];
    }
    await fs.rm(this.uploadsDir, { recursive: true, force: true });
    await fs.mkdir(this.uploadsDir, { recursive: true });
    for (const [productId, productImages] of Object.entries(payload.images || {})) {
      for (const [imageName, image] of Object.entries(productImages || {})) {
        const targetDir = path.join(this.uploadsDir, productId);
        await fs.mkdir(targetDir, { recursive: true });
        await fs.writeFile(path.join(targetDir, imageName), Buffer.from(image.data, 'base64'));
      }
    }
    this.data = restored;
    this.log('Backup restored', 'backup', { fileName });
    await this.save();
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
