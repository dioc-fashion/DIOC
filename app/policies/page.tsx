import type { Metadata } from 'next';
import Link from 'next/link';
import { policies } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Policies',
  description: 'Shipping, returns, payment, terms and privacy information for shopping with DIOC.',
  alternates: { canonical: '/policies' },
};

export default function PoliciesIndex() {
  return (
    <main className="simple-page policies-index">
      <p className="eyebrow">DIOC policies</p>
      <h1>Clear, considered<br /><em>client care.</em></h1>
      <p className="lead">
        Everything you need to know about delivery, returns, payment, terms and privacy when
        shopping with DIOC.
      </p>
      <div className="policies-index-list">
        {Object.values(policies).map((policy) => (
          <Link href={`/policies/${policy.slug}`} key={policy.slug} className="policies-index-item">
            <div>
              <h2>{policy.title}</h2>
              <p>{policy.summary}</p>
            </div>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
