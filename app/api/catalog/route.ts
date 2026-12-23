import { getCatalogSnapshot } from '@/lib/catalog-server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const snapshot = await getCatalogSnapshot();
  return Response.json(
    {
      ...snapshot.manifest,
      productIds: snapshot.products.map((product) => product.id).sort(),
      count: snapshot.products.length,
      source: snapshot.source,
    },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } },
  );
}
