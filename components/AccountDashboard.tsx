'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCart } from '@/components/StoreProvider';
import { effectivePrice, formatKes } from '@/lib/catalog';
import { siteConfig } from '@/lib/config';

export function AccountDashboard() {
  const { items, wishlist } = useCart();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const pieceCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + effectivePrice(item.product) * item.quantity, 0);

  return (
    <div className="account-grid">
      <section className="auth-card account-card">
        <p className="eyebrow">Your bag</p>
        <h2>{hydrated && pieceCount ? `${pieceCount} piece${pieceCount === 1 ? '' : 's'} in your bag` : 'Your bag is empty'}</h2>
        <p>
          {hydrated && pieceCount
            ? `Estimated total ${formatKes(total)}. Review your bag to send an order conversation on WhatsApp.`
            : 'Pieces you add to your bag are saved on this device so you can return to them later.'}
        </p>
        <div className="account-actions">
          <Link className="primary" href="/cart">Open bag <span>→</span></Link>
          <Link className="underlink" href="/shop">Continue shopping <span>→</span></Link>
        </div>
      </section>

      <section className="auth-card account-card">
        <p className="eyebrow">Wishlist</p>
        <h2>{hydrated && wishlist.length ? `${wishlist.length} saved piece${wishlist.length === 1 ? '' : 's'}` : 'Nothing saved yet'}</h2>
        <p>Tap the heart on any piece to keep it in your wishlist on this device.</p>
        <div className="account-actions">
          <Link className="primary" href="/wishlist">View wishlist <span>→</span></Link>
        </div>
      </section>

      <section className="auth-card account-card account-card-wide">
        <p className="eyebrow">Personal client care</p>
        <h2>Shop with a personal touch</h2>
        <p>
          No account or password is needed at DIOC. Our team handles every order personally on WhatsApp,
          confirming availability, delivery and payment before anything is sent. Your bag and wishlist
          stay private in your browser on this device.
        </p>
        <div className="account-actions">
          <a
            className="primary"
            href={siteConfig.whatsappLink('Hello DIOC, I would like some assistance with my order.')}
            target="_blank"
            rel="noreferrer"
          >
            Contact DIOC on WhatsApp
          </a>
          <Link className="underlink" href="/contact">Other ways to reach us <span>→</span></Link>
        </div>
      </section>
    </div>
  );
}
