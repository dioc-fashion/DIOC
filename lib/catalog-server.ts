import 'server-only';
import { createHash } from 'node:crypto';
import type { Product } from '@/lib/catalog';
import publishedCatalogJson from '@/lib/published-catalog.json';
import manifest from '@/lib/published-catalog.manifest.json';

export async function getCatalogProducts(): Promise<Product[]> {
  const products = publishedCatalogJson as unknown as Product[];
  const version = createHash('sha256')
    .update(`${JSON.stringify(products, null, 2)}\n`)
    .digest('hex');
  const ids = products.map((product) => product.id).sort();
  if (version !== manifest.version || products.length !== manifest.productCount
    || JSON.stringify(ids) !== JSON.stringify(manifest.productIds)) {
    throw new Error('Published catalogue failed its version and product ID integrity check.');
  }
  return products;
}
