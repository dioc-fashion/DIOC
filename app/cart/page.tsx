'use client';

import Link from 'next/link';
import { useCart } from '@/components/StoreProvider';
import { effectivePrice, formatKes } from '@/lib/catalog';
import { siteConfig } from '@/lib/config';

export default function CartPage() {
  const { items, setDrawerOpen } = useCart();
  const total = items.reduce((sum, item) => sum + effectivePrice(item.product) * item.quantity, 0);
  const freeDelivery = total >= siteConfig.freeDeliveryThreshold;

  return (
    <main className="simple-page">
      <p className="eyebrow">Your selection</p>
      <h1>Shopping bag.</h1>
      {items.length ? (
        <>
          <div className="bag-summary">
            {items.map((item) => (
              <div key={`${item.product.id}-${item.size}-${item.color}`}>
                <span>
                  {item.product.name} · {item.size} · {item.color} · Qty {item.quantity}
                  <br />
                  <small>{formatKes(effectivePrice(item.product))} each</small>
                </span>
                <b>{formatKes(effectivePrice(item.product) * item.quantity)}</b>
              </div>
            ))}
          </div>
          <p><b>Estimated total: {formatKes(total)}</b></p>
          <p className="bag-note">
            {freeDelivery
              ? 'Complimentary delivery applies to this order.'
              : `Delivery is complimentary on orders of ${formatKes(siteConfig.freeDeliveryThreshold)} and above.`}
          </p>
          <button className="primary" onClick={() => setDrawerOpen(true)}>Review and order <span>→</span></button>
          <p className="bag-note">
            <Link href="/policies/shipping">Shipping</Link>, <Link href="/policies/returns">returns</Link> and{' '}
            <Link href="/policies/payments">payment</Link> information.
          </p>
        </>
      ) : (
        <>
          <p>Your bag is currently empty.</p>
          <Link href="/shop" className="primary">Shop the collection <span>→</span></Link>
        </>
      )}
    </main>
  );
}
