import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalogProducts } from '@/lib/catalog-server';
import { ProductDetail } from './product-detail';
import { ProductCard } from '@/components/ProductCard';
import { StaggerContainer } from '@/components/animation/StaggerContainer';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = (await getCatalogProducts()).find((entry) => entry.slug === slug);
  if (!product) return { title: 'Piece not found' };
  const description = product.description || `${product.name} — ${product.category} from DIOC. Contact us on WhatsApp for availability, sizing and delivery.`;
  const image = product.images[0];
  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} | DIOC`,
      description,
      url: `/products/${product.slug}`,
      images: image ? [image] : undefined,
    },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const products = await getCatalogProducts();
  const product = products.find((entry) => entry.slug === slug);
  if (!product) notFound();
  const audience = product.targetAudience ?? product.gender;
  const related = [
    ...products.filter((item) => item.id !== product.id && (item.targetAudience ?? item.gender) === audience),
    ...products.filter((item) => item.id !== product.id && (item.targetAudience ?? item.gender) !== audience),
  ].slice(0, 3);

  return (
    <main>
      <ProductDetail key={product.id} product={product} />
      {related.length > 0 ? (
        <section className="section related">
          <div className="section-head">
            <div><p className="eyebrow">You may also like</p><h2>More to discover</h2></div>
          </div>
          <StaggerContainer className="product-grid">
            {related.map((item) => <ProductCard key={item.id} product={item} />)}
          </StaggerContainer>
        </section>
      ) : null}
    </main>
  );
}
