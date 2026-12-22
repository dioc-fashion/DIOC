import { getCatalogProducts } from '@/lib/catalog-server';
import manifest from '@/lib/published-catalog.manifest.json';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const products = await getCatalogProducts();
  return Response.json(
    { ...manifest, productIds: products.map((product) => product.id).sort(), count: products.length },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } },
  );
}
