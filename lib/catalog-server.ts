import 'server-only';
import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { Product } from '@/lib/catalog';
import publishedCatalogJson from '@/lib/published-catalog.json';
import bundledManifestJson from '@/lib/published-catalog.manifest.json';

export type CatalogManifest = {
  version: string;
  publishedAt: string;
  generatedAt: string;
  productCount: number;
  productIds: string[];
};

export type CatalogSnapshot = {
  products: Product[];
  manifest: CatalogManifest;
  source: 'cloud' | 'bundled';
};

type CatalogKv = {
  get(key: string, type?: 'text'): Promise<string | null>;
};

const CATALOG_IMAGE_PATTERN = /^[a-f0-9]{20}-\d{1,2}-[a-f0-9]{12}\.(?:jpg|png|webp)$/;
const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseManifest(value: unknown): CatalogManifest | null {
  if (!isPlainObject(value)) return null;
  const { version, publishedAt, generatedAt, productCount, productIds } = value;
  if (typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) return null;
  if (typeof generatedAt !== 'string' || !Number.isFinite(Date.parse(generatedAt))) return null;
  if (typeof publishedAt !== 'string' || !Number.isFinite(Date.parse(publishedAt))) return null;
  if (!Number.isInteger(productCount) || (productCount as number) < 0) return null;
  if (!Array.isArray(productIds) || productIds.some((id) => typeof id !== 'string')) return null;
  return { version, publishedAt, generatedAt, productCount: productCount as number, productIds: productIds as string[] };
}

function validateSnapshot(productsValue: unknown, manifestValue: unknown): CatalogSnapshot['products'] | null {
  const manifest = parseManifest(manifestValue);
  if (!manifest || !Array.isArray(productsValue)) return null;
  const products = productsValue as Product[];
  if (products.length !== manifest.productCount) return null;
  if (products.some((product) => !isPlainObject(product)
    || typeof product.id !== 'string'
    || typeof product.slug !== 'string'
    || !Array.isArray(product.images)
    || product.images.some((image) => typeof image !== 'string'))) {
    return null;
  }
  const version = createHash('sha256')
    .update(`${JSON.stringify(products, null, 2)}\n`)
    .digest('hex');
  if (version !== manifest.version) return null;
  const ids = products.map((product) => product.id).sort();
  if (JSON.stringify(ids) !== JSON.stringify([...manifest.productIds].sort())) return null;
  return products;
}

let bundledSnapshot: CatalogSnapshot | null = null;

function getBundledSnapshot(): CatalogSnapshot {
  if (bundledSnapshot) return bundledSnapshot;
  const products = validateSnapshot(publishedCatalogJson, bundledManifestJson);
  if (!products) throw new Error('Published catalogue failed its version and product ID integrity check.');
  bundledSnapshot = {
    products,
    manifest: bundledManifestJson as CatalogManifest,
    source: 'bundled',
  };
  return bundledSnapshot;
}

async function getCatalogKv(): Promise<CatalogKv | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const kv = (env as unknown as { CATALOG_KV?: CatalogKv }).CATALOG_KV;
    return kv && typeof kv.get === 'function' ? kv : null;
  } catch {
    return null;
  }
}

async function readCloudSnapshot(kv: CatalogKv | null): Promise<CatalogSnapshot | null> {
  if (!kv) return null;
  try {
    const [manifestRaw, catalogueRaw] = await Promise.all([
      kv.get('catalog:manifest'),
      kv.get('catalog:published'),
    ]);
    if (!manifestRaw || !catalogueRaw) return null;
    const manifestValue: unknown = JSON.parse(manifestRaw);
    const manifest = parseManifest(manifestValue);
    if (!manifest) return null;
    const products = validateSnapshot(JSON.parse(catalogueRaw), manifest);
    if (!products) return null;
    return { products, manifest, source: 'cloud' };
  } catch {
    return null;
  }
}

export async function getCatalogSnapshot(): Promise<CatalogSnapshot> {
  const bundled = getBundledSnapshot();
  const cloud = await readCloudSnapshot(await getCatalogKv());
  if (!cloud) return bundled;
  if (Date.parse(cloud.manifest.generatedAt) > Date.parse(bundled.manifest.generatedAt)) return cloud;
  return bundled;
}

export async function getCatalogProducts(): Promise<Product[]> {
  return (await getCatalogSnapshot()).products;
}

export async function getCatalogImage(fileName: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null> {
  if (!CATALOG_IMAGE_PATTERN.test(fileName)) return null;
  const kv = await getCatalogKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(`image:${fileName}`);
    if (!raw) return null;
    const stored: unknown = JSON.parse(raw);
    if (!isPlainObject(stored)) return null;
    const { mimeType, data } = stored;
    if (typeof mimeType !== 'string' || !IMAGE_MIME_TYPES.has(mimeType) || typeof data !== 'string' || !data) return null;
    const decoded = Buffer.from(data, 'base64');
    if (!decoded.length) return null;
    const bytes = new Uint8Array(decoded.length);
    bytes.set(decoded);
    return { bytes, mimeType };
  } catch {
    return null;
  }
}
