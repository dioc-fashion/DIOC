import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { policies } from '@/lib/content';
import { PolicyArticle } from '@/components/PolicyArticle';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(policies).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const policy = policies[(await params).slug];
  if (!policy) return {};
  return {
    title: policy.title,
    description: policy.summary,
    alternates: { canonical: `/policies/${policy.slug}` },
    openGraph: {
      title: `${policy.title} | DIOC`,
      description: policy.summary,
      url: `/policies/${policy.slug}`,
    },
  };
}

export default async function Policy({ params }: Props) {
  const policy = policies[(await params).slug];
  if (!policy) notFound();
  return (
    <main className="policy-page">
      <PolicyArticle policy={policy} />
    </main>
  );
}
