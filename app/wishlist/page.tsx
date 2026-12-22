import type { Metadata } from 'next';
import { getCatalogProducts } from '@/lib/catalog-server';
import WishlistProducts from '@/components/WishlistProducts';

export const metadata: Metadata = {
  title: 'Wishlist',
  description: 'Pieces you have saved to your DIOC wishlist on this device.',
  robots: { index: false, follow: true },
};

export const dynamic = 'force-dynamic';

export default async function WishlistPage() {
  return <WishlistProducts products={await getCatalogProducts()} />;
}
