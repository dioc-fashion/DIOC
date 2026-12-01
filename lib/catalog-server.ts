
import 'server-only';
import type { Product } from '@/lib/catalog';
import { publishedCatalog } from '@/lib/published-catalog';

export async function getCatalogProducts(): Promise<Product[]> {
  return publishedCatalog;
}

