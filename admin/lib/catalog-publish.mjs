import { createHash } from 'node:crypto';

export const MAX_EXPORT_BYTES = 64 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PRODUCTS = 10_000;
export const MAX_IMAGES_PER_PRODUCT = 12;
const AUDIENCES = new Set(['men', 'women', 'boys', 'girls', 'unisex_kids', 'unisex']);
const MIME_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function fail(message) {
  throw new Error(message);
}

export function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

export function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function splitList(value) {
  return typeof value === 'string'
    ? [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]
    : [];
}

function imageBytes(image, productName) {
  if (!image || typeof image.mime_type !== 'string' || !MIME_EXTENSIONS.has(image.mime_type)) {
    fail(`"${productName}" has an unsupported product image.`);
  }

  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image.data_url ?? '');
  if (!match || match[1] !== image.mime_type) {
    fail(`"${productName}" has an invalid image payload.`);
  }

  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString('base64') !== match[2]) {
    fail(`"${productName}" has an invalid or oversized image.`);
  }

  const validSignature = image.mime_type === 'image/jpeg'
    ? bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : image.mime_type === 'image/png'
      ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      : bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) fail(`"${productName}" image data does not match its format.`);

  return bytes;
}

export function normalizeAudience(value) {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!raw) return 'unisex';
  if (raw === 'kids') return 'unisex_kids';
  return raw;
}

function mapProduct(product, imagePaths) {
  if (!product || typeof product !== 'object' || typeof product.id !== 'string' || !product.id.trim()) {
    fail('The export contains a product with an invalid identifier.');
  }
  if (typeof product.name !== 'string' || !product.name.trim() || typeof product.category !== 'string' || !product.category.trim()) {
    fail('A published product is missing its name or category.');
  }
  const audience = normalizeAudience(product.target_audience);
  if (!AUDIENCES.has(audience)) {
    fail(`"${product.name}" has an unsupported target audience.`);
  }
  if (!Number.isFinite(product.price) || product.price < 0 || !Number.isInteger(product.stock) || product.stock < 0) {
    fail(`"${product.name}" must have a valid price and non-negative stock to appear online.`);
  }
  if (typeof product.created_at !== 'string' || !Number.isFinite(Date.parse(product.created_at))) {
    fail(`"${product.name}" has an invalid creation date.`);
  }

  const idSuffix = digest(product.id).slice(0, 8);
  const sale = Boolean(product.is_sale && Number.isFinite(product.previous_price) && product.previous_price > 0);
  const fallbackCollection = audience.replace('_', ' ');
  const collectionName = typeof product.collection === 'string' && product.collection.trim()
    ? product.collection
    : fallbackCollection;
  const defaultCollectionId = typeof product.collection_id === 'string' && product.collection_id.startsWith('default-')
    ? product.collection_id
    : undefined;

  return {
    id: product.id,
    slug: `${slugify(product.name) || 'product'}-${idSuffix}`,
    name: product.name.trim(),
    gender: ['men', 'women', 'boys', 'girls'].includes(audience) ? audience : 'unisex',
    targetAudience: audience,
    collection: defaultCollectionId ? slugify(defaultCollectionId) : slugify(collectionName),
    createdAt: product.created_at || undefined,
    category: product.category.trim(),
    price: sale ? product.previous_price : product.price,
    salePrice: sale ? product.price : undefined,
    description: typeof product.description === 'string' ? product.description : '',
    images: imagePaths,
    imagePositions: imagePaths.map(() => '50% 50%'),
    sizes: splitList(product.sizes).length ? splitList(product.sizes) : ['One size'],
    colors: splitList(product.colours).length ? splitList(product.colours) : ['Default'],
    featured: Boolean(product.featured),
    new: Boolean(product.is_new),
    sale,
    available: product.stock > 0,
    stock: product.stock,
  };
}

export async function buildPublishedCatalogue(catalogExport, options = {}) {
  if (catalogExport?.format_version !== 1 || !Array.isArray(catalogExport.products) || catalogExport.products.length > MAX_PRODUCTS) {
    fail('Unsupported catalogue export format or product count.');
  }

  const generatedAt = typeof options.generatedAt === 'string' && Number.isFinite(Date.parse(options.generatedAt))
    ? options.generatedAt
    : typeof catalogExport.generated_at === 'string' && Number.isFinite(Date.parse(catalogExport.generated_at))
      ? catalogExport.generated_at
      : new Date().toISOString();

  const productIds = new Set();
  const published = [];
  const images = new Map();

  for (const product of catalogExport.products) {
    if (!product || !['draft', 'published', 'archived'].includes(product.status)) {
      fail('The export contains a product with an invalid publication status.');
    }
    if (product.status !== 'published') continue;
    if (productIds.has(product.id)) fail('The export contains duplicate product identifiers.');
    productIds.add(product.id);
    if (!Array.isArray(product.images) || product.images.length > MAX_IMAGES_PER_PRODUCT) {
      fail(`"${product.name || 'A product'}" has an invalid number of images.`);
    }

    const imagePaths = [];
    for (const [index, image] of product.images.entries()) {
      const bytes = imageBytes(image, product.name || 'Product');
      const extension = MIME_EXTENSIONS.get(image.mime_type);
      const fileName = `${digest(product.id).slice(0, 20)}-${index + 1}-${digest(bytes).slice(0, 12)}.${extension}`;
      images.set(fileName, { bytes, mimeType: image.mime_type });
      imagePaths.push(`/catalog-images/${fileName}`);
    }
    published.push(mapProduct(product, imagePaths));
  }

  published.sort((a, b) => Date.parse(b.createdAt ?? '') - Date.parse(a.createdAt ?? '') || b.id.localeCompare(a.id));
  const tsOutput = `import type { Product } from './catalog';\n\nexport const publishedCatalog: Product[] = ${JSON.stringify(published, null, 2)};\n`;
  const jsonOutput = JSON.stringify(published, null, 2) + '\n';
  const catalogueVersion = digest(Buffer.from(jsonOutput, 'utf8'));
  const manifest = {
    version: catalogueVersion,
    publishedAt: generatedAt,
    generatedAt,
    productCount: published.length,
    productIds: published.map((product) => product.id).sort(),
  };
  const manifestOutput = JSON.stringify(manifest, null, 2) + '\n';

  return { generatedAt, published, images, tsOutput, jsonOutput, manifest, manifestOutput };
}
